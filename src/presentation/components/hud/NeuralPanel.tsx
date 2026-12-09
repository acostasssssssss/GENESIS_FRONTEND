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
  recentTools?: string[]
  isVisible?: boolean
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

function rgbStr(rgb: [number, number, number], alpha: number): string {
  return `rgba(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}, ${alpha})`
}

export function NeuralPanel({
  agentStatus,
  activeSkill,
  entries,
  lastModel,
  recentTools = [],
  isVisible = true,
}: NeuralPanelProps) {
  const canvasWrapRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const statusRef = useRef<AgentStatus>(agentStatus)
  statusRef.current = agentStatus
  const isVisibleRef = useRef<boolean>(isVisible)
  isVisibleRef.current = isVisible

  const theme = HOLO_STATE_THEMES[agentStatus]
  const isActive =
    agentStatus === 'listening' ||
    agentStatus === 'thinking' ||
    agentStatus === 'running_skill' ||
    agentStatus === 'speaking'

  // Red neuronal multicolor 3D-depth en Canvas 2D con limpieza estricta
  useEffect(() => {
    const wrap = canvasWrapRef.current
    const canvas = canvasRef.current
    if (!wrap || !canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = 240
    let height = 128

    const resize = () => {
      const rect = wrap.getBoundingClientRect()
      width = Math.max(180, Math.floor(rect.width))
      height = Math.max(108, Math.floor(rect.height))
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(wrap)

    // 18 nodos en 2 capas de profundidad (z: 0.4 fondo .. 1.0 frente) con 3 tonos
    const nodes = Array.from({ length: 18 }, (_, i) => ({
      x: 16 + ((i * 41) % Math.max(60, width - 32)),
      y: 14 + ((i * 31) % Math.max(40, height - 28)),
      vx: (i % 2 === 0 ? 1 : -1) * (12 + (i % 4) * 5),
      vy: (i % 3 === 0 ? 1 : -1) * (10 + (i % 3) * 4),
      depth: i % 3 === 0 ? 1.0 : i % 3 === 1 ? 0.72 : 0.45,
      tone: (i % 3) as 0 | 1 | 2,
    }))

    const curPrimary: [number, number, number] = [
      ...HOLO_STATE_THEMES[statusRef.current].primaryRgb,
    ]
    const curSecondary: [number, number, number] = [
      ...HOLO_STATE_THEMES[statusRef.current].secondaryRgb,
    ]
    const curAccent: [number, number, number] = [
      ...HOLO_STATE_THEMES[statusRef.current].accentRgb,
    ]

    let curSpeedMult = 0.8
    let elapsed = 0
    let lastTime = performance.now()
    let animationFrameId = 0
    let isDisposed = false

    const draw = (now: number) => {
      if (isDisposed || document.hidden || !isVisibleRef.current) {
        animationFrameId = 0
        return
      }
      const dt = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now
      elapsed += dt

      const st = statusRef.current
      const targetTheme = HOLO_STATE_THEMES[st]
      const smooth = 1 - Math.exp(-5 * dt)

      for (let i = 0; i < 3; i++) {
        curPrimary[i] = lerp(curPrimary[i], targetTheme.primaryRgb[i], smooth)
        curSecondary[i] = lerp(curSecondary[i], targetTheme.secondaryRgb[i], smooth)
        curAccent[i] = lerp(curAccent[i], targetTheme.accentRgb[i], smooth)
      }

      const targetSpeedMult =
        st === 'thinking' || st === 'running_skill'
          ? 2.35
          : st === 'speaking' || st === 'listening'
            ? 1.7
            : st === 'error'
              ? 2.0
              : 0.75
      curSpeedMult += (targetSpeedMult - curSpeedMult) * smooth

      const tones: [number, number, number][] = [curPrimary, curSecondary, curAccent]
      const pulseDensity =
        st === 'thinking' || st === 'running_skill' || st === 'speaking' ? 2 : 3

      ctx.clearRect(0, 0, width, height)
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'

      for (const n of nodes) {
        n.x += n.vx * dt * curSpeedMult * n.depth
        n.y += n.vy * dt * curSpeedMult * n.depth
        if (n.x < 10) {
          n.x = 10
          n.vx = Math.abs(n.vx)
        } else if (n.x > width - 10) {
          n.x = width - 10
          n.vx = -Math.abs(n.vx)
        }
        if (n.y < 10) {
          n.y = 10
          n.vy = Math.abs(n.vy)
        } else if (n.y > height - 10) {
          n.y = height - 10
          n.vy = -Math.abs(n.vy)
        }
      }

      // Sinapsis con haces en degradado entre tonos + pulsos con estela
      const maxDist = Math.min(84, width * 0.36)
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i]
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j]
          const dist = Math.hypot(a.x - b.x, a.y - b.y)
          if (dist < maxDist) {
            const depthAvg = (a.depth + b.depth) * 0.5
            const alpha = (1 - dist / maxDist) * 0.52 * depthAvg
            const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y)
            grad.addColorStop(0, rgbStr(tones[a.tone], alpha))
            grad.addColorStop(1, rgbStr(tones[b.tone], alpha))
            ctx.strokeStyle = grad
            ctx.lineWidth = 0.7 + depthAvg * 0.8
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(b.x, b.y)
            ctx.stroke()

            // Pulsos brillantes viajando con estela corta
            if ((i + j) % pulseDensity === 0) {
              const tPulse = (elapsed * 0.65 * curSpeedMult + (i * 0.17 + j * 0.11)) % 1
              const tTail = Math.max(0, tPulse - 0.14)
              const px = lerp(a.x, b.x, tPulse)
              const py = lerp(a.y, b.y, tPulse)
              const tx = lerp(a.x, b.x, tTail)
              const ty = lerp(a.y, b.y, tTail)

              ctx.strokeStyle = rgbStr(tones[b.tone], 0.85 * depthAvg)
              ctx.lineWidth = 1.8 * depthAvg
              ctx.beginPath()
              ctx.moveTo(tx, ty)
              ctx.lineTo(px, py)
              ctx.stroke()

              ctx.fillStyle = `rgba(255,255,255,${0.9 * depthAvg})`
              ctx.beginPath()
              ctx.arc(px, py, 1.5 * depthAvg, 0, Math.PI * 2)
              ctx.fill()
            }
          }
        }
      }

      // Nodos multicolor con doble halo radial según profundidad
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i]
        const baseR = (4.5 + n.depth * 4.5) + Math.sin(elapsed * 3.2 * curSpeedMult + i) * 1.4
        const outerGrad = ctx.createRadialGradient(n.x, n.y, 0.5, n.x, n.y, baseR)
        outerGrad.addColorStop(0, `rgba(255,255,255,${0.95 * n.depth})`)
        outerGrad.addColorStop(0.32, rgbStr(tones[n.tone], 0.85 * n.depth))
        outerGrad.addColorStop(0.68, rgbStr(tones[(n.tone + 1) % 3], 0.32 * n.depth))
        outerGrad.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = outerGrad
        ctx.beginPath()
        ctx.arc(n.x, n.y, baseR, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.restore()
      animationFrameId = requestAnimationFrame(draw)
    }

    const startOrPause = () => {
      if (document.hidden || !isVisibleRef.current) {
        if (animationFrameId) {
          cancelAnimationFrame(animationFrameId)
          animationFrameId = 0
        }
      } else if (!isDisposed && !animationFrameId) {
        lastTime = performance.now()
        animationFrameId = requestAnimationFrame(draw)
      }
    }

    document.addEventListener('visibilitychange', startOrPause)
    startOrPause()

    return () => {
      isDisposed = true
      document.removeEventListener('visibilitychange', startOrPause)
      cancelAnimationFrame(animationFrameId)
      resizeObserver.disconnect()
    }
  }, [isVisible])

  const latestEntries = entries.slice(0, 3)

  return (
    <aside className="holo-glass-3d holo-tilt-right rounded-xl p-4 flex flex-col justify-between gap-3 h-full min-h-[280px] lg:min-h-0 overflow-hidden">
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

        {/* Espectro de frecuencias con gradiente 3-tonos y glow neón */}
        <div
          className="mt-3 h-11 rounded-lg bg-slate-950/60 px-2.5 py-1.5 flex items-end justify-between gap-1 border transition-colors duration-700"
          style={{ borderColor: theme.border }}
          aria-hidden="true"
        >
          {SPECTRUM_BASE.map((h, idx) => {
            const targetH = isActive ? h : Math.max(5, Math.round(h * 0.35))
            const topColor = idx % 3 === 0 ? theme.accent : theme.secondary
            return (
              <motion.span
                key={idx}
                className="flex-1 rounded-full"
                style={{
                  background: `linear-gradient(to top, ${theme.primary}, ${topColor})`,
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

      {/* Red Neuronal Multicolor Canvas 2D */}
      <div
        ref={canvasWrapRef}
        className="h-[128px] rounded-lg bg-slate-950/60 p-1 flex items-center justify-center border transition-colors duration-700 overflow-hidden"
        style={{ borderColor: theme.border }}
      >
        <canvas
          ref={canvasRef}
          className="w-full h-full block"
          aria-label="Actividad neuronal multicolor de GÉNESIS"
        />
      </div>

      {/* Micro-feed de últimos 3 procesos internos + tools recientes */}
      <div className="space-y-1.5 font-mono-tech">
        {recentTools.length > 0 && (
          <div className="flex items-center gap-1 flex-wrap pb-1">
            {recentTools.slice(0, 4).map((tool) => (
              <span
                key={tool}
                className="px-1.5 py-0.5 rounded border border-amber-400/35 bg-amber-500/10 text-amber-300 text-[9px] tracking-wide truncate max-w-[140px]"
              >
                {tool}
              </span>
            ))}
          </div>
        )}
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
