import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import type {
  AgentStatus,
  TelemetryEntry,
} from '../../../domain/entities/agent'
import { HOLO_STATE_THEMES } from '../../theme/holoTheme'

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

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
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

  const theme = HOLO_STATE_THEMES[agentStatus]
  const isActive =
    agentStatus === 'listening' ||
    agentStatus === 'thinking' ||
    agentStatus === 'running_skill' ||
    agentStatus === 'speaking'

  // Red neuronal en Canvas 2D con pulsos sinápticos, halo radial e interpolación neón
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const width = 240
    const height = 114
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = width * dpr
    canvas.height = height * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const nodes = Array.from({ length: 15 }, (_, i) => ({
      x: 18 + ((i * 39) % (width - 36)),
      y: 16 + ((i * 29) % (height - 32)),
      vx: (i % 2 === 0 ? 1 : -1) * (0.2 + (i % 4) * 0.08),
      vy: (i % 3 === 0 ? 1 : -1) * (0.16 + (i % 3) * 0.07),
    }))

    const currentPrimary: [number, number, number] = [
      ...HOLO_STATE_THEMES[statusRef.current].primaryRgb,
    ]
    const currentSecondary: [number, number, number] = [
      ...HOLO_STATE_THEMES[statusRef.current].secondaryRgb,
    ]

    let animationFrameId = 0
    let lastTime = performance.now()

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now

      const st = statusRef.current
      const targetTheme = HOLO_STATE_THEMES[st]
      const smooth = Math.min(1, dt * 5)

      for (let i = 0; i < 3; i++) {
        currentPrimary[i] = lerp(currentPrimary[i], targetTheme.primaryRgb[i], smooth)
        currentSecondary[i] = lerp(currentSecondary[i], targetTheme.secondaryRgb[i], smooth)
      }

      const speedMult =
        st === 'thinking' || st === 'running_skill'
          ? 2.4
          : st === 'speaking' || st === 'listening'
            ? 1.75
            : 0.75

      const pRgb = `${Math.round(currentPrimary[0])}, ${Math.round(currentPrimary[1])}, ${Math.round(currentPrimary[2])}`
      const sRgb = `${Math.round(currentSecondary[0])}, ${Math.round(currentSecondary[1])}, ${Math.round(currentSecondary[2])}`

      ctx.clearRect(0, 0, width, height)
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'

      for (const n of nodes) {
        n.x += n.vx * speedMult
        n.y += n.vy * speedMult
        if (n.x < 10 || n.x > width - 10) n.vx *= -1
        if (n.y < 10 || n.y > height - 10) n.vy *= -1
      }

      // Sinapsis luminosas + pulsos viajando por las conexiones
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[i].x - nodes[j].x
          const dy = nodes[i].y - nodes[j].y
          const dist = Math.hypot(dx, dy)
          if (dist < 76) {
            const alpha = (1 - dist / 76) * 0.48
            ctx.strokeStyle = `rgba(${pRgb}, ${alpha})`
            ctx.lineWidth = 1.1
            ctx.beginPath()
            ctx.moveTo(nodes[i].x, nodes[i].y)
            ctx.lineTo(nodes[j].x, nodes[j].y)
            ctx.stroke()

            // Pulso viajero en algunas conexiones
            if ((i + j) % 3 === 0) {
              const tPulse = ((now * 0.0007 * speedMult + (i + j) * 0.23) % 1)
              const px = lerp(nodes[i].x, nodes[j].x, tPulse)
              const py = lerp(nodes[i].y, nodes[j].y, tPulse)
              ctx.fillStyle = `rgba(${sRgb}, 0.95)`
              ctx.beginPath()
              ctx.arc(px, py, 1.7, 0, Math.PI * 2)
              ctx.fill()
            }
          }
        }
      }

      // Nodos con halo radial brillante
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i]
        const r = 6 + Math.sin(now * 0.004 * speedMult + i) * 2
        const grad = ctx.createRadialGradient(n.x, n.y, 0.5, n.x, n.y, r)
        grad.addColorStop(0, 'rgba(255,255,255,0.95)')
        grad.addColorStop(0.35, `rgba(${sRgb}, 0.85)`)
        grad.addColorStop(1, `rgba(${pRgb}, 0)`)
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(n.x, n.y, r, 0, Math.PI * 2)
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
          <h2
            className="font-display text-xs tracking-[0.24em] uppercase transition-colors duration-700"
            style={{ color: theme.secondary }}
          >
            GENESIS
          </h2>
          {lastModel && (
            <span className="font-mono-tech text-[10px] text-slate-400 truncate max-w-[130px]">
              {lastModel}
            </span>
          )}
        </div>
        <p className="mt-1 font-mono-tech text-[11px] text-slate-300/85 leading-snug">
          {activeSkill
            ? `Ejecutando skill: ${activeSkill}...`
            : PROCESS_PHRASES[agentStatus]}
        </p>

        {/* Espectro de frecuencias con gradiente vertical y glow neón */}
        <div
          className="mt-3 h-11 rounded-lg bg-slate-950/60 px-2.5 py-1.5 flex items-end justify-between gap-1 border transition-colors duration-700"
          style={{ borderColor: theme.border }}
          aria-hidden="true"
        >
          {SPECTRUM_BASE.map((h, idx) => {
            const targetH = isActive ? h : Math.max(5, Math.round(h * 0.35))
            return (
              <motion.span
                key={idx}
                className="flex-1 rounded-full"
                style={{
                  background: `linear-gradient(to top, ${theme.primary}, ${theme.secondary})`,
                  boxShadow: `0 0 8px ${theme.glow}`,
                }}
                animate={{
                  height: [
                    Math.max(4, Math.round(targetH * 0.35)),
                    targetH,
                    Math.max(4, Math.round(targetH * 0.5)),
                  ],
                  opacity: isActive ? [0.6, 1, 0.6] : [0.3, 0.6, 0.3],
                }}
                transition={{
                  duration: isActive ? 0.62 : 2.1,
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
      <div
        className="rounded-lg bg-slate-950/55 p-2 flex items-center justify-center border transition-colors duration-700"
        style={{ borderColor: theme.border }}
      >
        <canvas
          ref={canvasRef}
          className="w-full h-[114px] block"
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
              <span
                className="text-[10px] shrink-0 transition-colors duration-700"
                style={{ color: theme.secondary }}
              >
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
