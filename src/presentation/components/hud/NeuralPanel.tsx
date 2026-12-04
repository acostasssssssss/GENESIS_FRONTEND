import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import type {
  AgentStatus,
  TelemetryEntry,
} from '../../../domain/entities/agent'

export interface NeuralPanelProps {
  agentStatus: AgentStatus
  activeSkill: string | null
  entries: TelemetryEntry[]
  lastModel?: string | null
}

const PROCESS_PHRASES: Record<AgentStatus, string> = {
  idle: 'En espera de comandos...',
  listening: 'Escuchando instrucciones...',
  thinking: 'Procesando ideas... Construyendo soluciones...',
  running_skill: 'Consultando herramientas externas...',
  speaking: 'Sintetizando respuesta final...',
  error: 'Diagnosticando anomalía del sistema...',
}

const SPECTRUM_BASE = [
  14, 24, 18, 30, 22, 34, 26, 38, 28, 36, 24, 32, 20, 28, 16, 22, 14, 18,
]

function formatTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '--:--:--'
  return date.toLocaleTimeString('es-CO', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export function NeuralPanel({
  agentStatus,
  activeSkill,
  entries,
  lastModel,
}: NeuralPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const statusRef = useRef<AgentStatus>(agentStatus)
  statusRef.current = agentStatus

  const isActive =
    agentStatus === 'listening' ||
    agentStatus === 'thinking' ||
    agentStatus === 'running_skill' ||
    agentStatus === 'speaking'

  const barColor =
    agentStatus === 'running_skill'
      ? '#fbbf24'
      : agentStatus === 'error'
        ? '#f43f5e'
        : agentStatus === 'speaking'
          ? '#34d399'
          : '#22d3ee'

  // Red neuronal en Canvas 2D con limpieza estricta
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const width = 240
    const height = 110
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = width * dpr
    canvas.height = height * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const nodes = Array.from({ length: 14 }, (_, i) => ({
      x: 20 + ((i * 37) % (width - 40)),
      y: 16 + ((i * 29) % (height - 32)),
      vx: ((i % 2 === 0 ? 1 : -1) * (0.2 + (i % 4) * 0.08)),
      vy: ((i % 3 === 0 ? 1 : -1) * (0.15 + (i % 3) * 0.07)),
    }))

    let animationFrameId = 0

    const draw = (now: number) => {
      const st = statusRef.current
      const speedMult =
        st === 'thinking' || st === 'running_skill'
          ? 2.2
          : st === 'speaking' || st === 'listening'
            ? 1.6
            : 0.7

      const strokeRgb =
        st === 'running_skill'
          ? '251, 191, 36'
          : st === 'error'
            ? '244, 63, 94'
            : st === 'speaking'
              ? '52, 211, 153'
              : '34, 211, 238'

      ctx.clearRect(0, 0, width, height)
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'

      for (const n of nodes) {
        n.x += n.vx * speedMult
        n.y += n.vy * speedMult
        if (n.x < 10 || n.x > width - 10) n.vx *= -1
        if (n.y < 10 || n.y > height - 10) n.vy *= -1
      }

      // Sinapsis
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[i].x - nodes[j].x
          const dy = nodes[i].y - nodes[j].y
          const dist = Math.hypot(dx, dy)
          if (dist < 72) {
            const alpha = (1 - dist / 72) * 0.42
            ctx.strokeStyle = `rgba(${strokeRgb}, ${alpha})`
            ctx.lineWidth = 1
            ctx.beginPath()
            ctx.moveTo(nodes[i].x, nodes[i].y)
            ctx.lineTo(nodes[j].x, nodes[j].y)
            ctx.stroke()
          }
        }
      }

      // Nodos pulsantes
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i]
        const pulse = 2 + Math.sin(now * 0.004 * speedMult + i) * 1.1
        ctx.fillStyle = `rgba(${strokeRgb}, 0.9)`
        ctx.beginPath()
        ctx.arc(n.x, n.y, Math.max(1.4, pulse), 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.restore()
      animationFrameId = requestAnimationFrame(draw)
    }

    animationFrameId = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(animationFrameId)
    }
  }, [])

  const latestEntries = entries.slice(0, 3)

  return (
    <aside className="holo-glass-3d holo-tilt-right rounded-xl p-4 flex flex-col justify-between gap-4 h-full min-h-[280px] lg:min-h-0 overflow-hidden">
      {/* Cabecera */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xs tracking-[0.24em] text-cyan-200 uppercase">
            GENESIS
          </h2>
          {lastModel && (
            <span className="font-mono-tech text-[10px] text-cyan-300/65 truncate max-w-[130px]">
              {lastModel}
            </span>
          )}
        </div>
        <p className="mt-1 font-mono-tech text-[11px] text-cyan-300/80 leading-snug">
          {activeSkill
            ? `Ejecutando skill: ${activeSkill}...`
            : PROCESS_PHRASES[agentStatus]}
        </p>

        {/* Espectro de frecuencias (18 barras) */}
        <div
          className="mt-3 h-11 rounded-lg border border-cyan-500/20 bg-slate-950/55 px-2.5 py-1.5 flex items-end justify-between gap-1"
          aria-hidden="true"
        >
          {SPECTRUM_BASE.map((h, idx) => {
            const targetH = isActive ? h : Math.max(5, Math.round(h * 0.35))
            return (
              <motion.span
                key={idx}
                className="flex-1 rounded-full"
                style={{ backgroundColor: barColor }}
                animate={{
                  height: [
                    Math.max(4, Math.round(targetH * 0.35)),
                    targetH,
                    Math.max(4, Math.round(targetH * 0.5)),
                  ],
                  opacity: isActive ? [0.55, 1, 0.55] : [0.25, 0.55, 0.25],
                }}
                transition={{
                  duration: isActive ? 0.65 : 2.1,
                  repeat: Infinity,
                  ease: 'easeInOut',
                  delay: idx * 0.04,
                }}
              />
            )
          })}
        </div>
      </div>

      {/* Red Neuronal Canvas 2D */}
      <div className="rounded-lg border border-cyan-500/20 bg-slate-950/50 p-2 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          className="w-full h-[110px] block"
          aria-label="Actividad neuronal de GÉNESIS"
        />
      </div>

      {/* Micro-feed de últimos 3 procesos internos */}
      <div className="space-y-1.5 font-mono-tech">
        <p className="text-[10px] tracking-[0.2em] text-slate-500 uppercase">
          PROCESOS RECIENTES
        </p>
        {latestEntries.length === 0 ? (
          <p className="text-[11px] text-slate-600">Sin actividad reciente.</p>
        ) : (
          latestEntries.map((entry) => (
            <div
              key={entry.id}
              className="flex items-start gap-2 text-[11px] leading-tight text-slate-300"
            >
              <span className="text-[10px] text-cyan-400/70 shrink-0">
                {formatTime(entry.timestamp)}
              </span>
              <span className="truncate">{entry.detail}</span>
            </div>
          ))
        )}
      </div>
    </aside>
  )
}
