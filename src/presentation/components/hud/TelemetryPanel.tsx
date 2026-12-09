import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { Globe, Sparkles } from 'lucide-react'
import type {
  AgentStatus,
  ConnectionState,
  SystemHealth,
  TelemetryEntry,
} from '../../../domain/entities/agent'
import type { GroqRateLimitState } from '../../../application/hooks/useGroqRateLimit'
import { HOLO_STATE_THEMES } from '../../theme/holoTheme'

export interface TelemetryPanelProps {
  entries: TelemetryEntry[]
  activeSkill: string | null
  agentStatus: AgentStatus
  connectionState: ConnectionState
  systemHealth?: SystemHealth | null
  rateLimit?: GroqRateLimitState
}

const STATUS_SUBTITLES: Record<AgentStatus, string> = {
  idle: 'En línea • Listo para asistirte',
  listening: 'Capturando señal de entrada...',
  thinking: 'Analizando solicitud...',
  running_skill: 'Ejecutando habilidad...',
  speaking: 'Transmitiendo respuesta...',
  error: 'Alerta en el núcleo del sistema',
}

interface EcgSpark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
}

function ecgSample(phase: number): number {
  const p = ((phase % 1) + 1) % 1
  if (p > 0.12 && p < 0.19) return -0.18 * Math.sin(((p - 0.12) / 0.07) * Math.PI)
  if (p >= 0.24 && p < 0.27) return 0.24 * ((p - 0.24) / 0.03)
  if (p >= 0.27 && p < 0.31) return -1.0 * Math.sin(((p - 0.27) / 0.04) * Math.PI)
  if (p >= 0.31 && p < 0.35) return 0.36 * Math.sin(((p - 0.31) / 0.04) * Math.PI)
  if (p >= 0.44 && p < 0.56) return -0.26 * Math.sin(((p - 0.44) / 0.12) * Math.PI)
  return 0
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function rgbStr(rgb: [number, number, number], alpha: number): string {
  return `rgba(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}, ${alpha})`
}

export function TelemetryPanel({
  entries,
  activeSkill,
  agentStatus,
  connectionState,
  systemHealth,
  rateLimit,
}: TelemetryPanelProps) {
  const ecgWrapRef = useRef<HTMLDivElement | null>(null)
  const ecgCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const globeWrapRef = useRef<HTMLDivElement | null>(null)
  const globeCanvasRef = useRef<HTMLCanvasElement | null>(null)

  const statusRef = useRef<AgentStatus>(agentStatus)
  statusRef.current = agentStatus

  const theme = HOLO_STATE_THEMES[agentStatus]
  const isConnected = connectionState === 'connected'
  const envLabel = systemHealth?.environment ?? 'development'
  const eventFill = Math.min(100, Math.max(14, entries.length * 4))

  // 1. Monitor ECG Holográfico en Canvas 2D (60fps + estela fosforescente + chispas)
  useEffect(() => {
    const wrap = ecgWrapRef.current
    const canvas = ecgCanvasRef.current
    if (!wrap || !canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = 220
    let height = 56
    const resize = () => {
      const rect = wrap.getBoundingClientRect()
      width = Math.max(160, Math.floor(rect.width))
      height = Math.max(48, Math.floor(rect.height))
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(wrap)

    const curPrimary: [number, number, number] = [...HOLO_STATE_THEMES[statusRef.current].primaryRgb]
    const curSecondary: [number, number, number] = [...HOLO_STATE_THEMES[statusRef.current].secondaryRgb]
    const curAccent: [number, number, number] = [...HOLO_STATE_THEMES[statusRef.current].accentRgb]

    let scanX = 0
    let phase = 0
    let curSpeed = 0.55
    let curAmp = 0.65
    const trail: { x: number; y: number }[] = []
    const sparks: EcgSpark[] = []
    let lastTime = performance.now()
    let animationFrameId = 0

    const renderEcg = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now

      const st = statusRef.current
      const tTheme = HOLO_STATE_THEMES[st]
      const smooth = 1 - Math.exp(-5 * dt)

      for (let i = 0; i < 3; i++) {
        curPrimary[i] = lerp(curPrimary[i], tTheme.primaryRgb[i], smooth)
        curSecondary[i] = lerp(curSecondary[i], tTheme.secondaryRgb[i], smooth)
        curAccent[i] = lerp(curAccent[i], tTheme.accentRgb[i], smooth)
      }

      const targetSpeed =
        st === 'thinking' || st === 'running_skill'
          ? 1.25
          : st === 'speaking' || st === 'listening'
            ? 0.92
            : st === 'error'
              ? 1.35
              : 0.52
      const targetAmp =
        st === 'speaking' || st === 'thinking' || st === 'running_skill'
          ? 0.92
          : st === 'listening'
            ? 0.8
            : 0.6

      curSpeed += (targetSpeed - curSpeed) * smooth
      curAmp += (targetAmp - curAmp) * smooth

      const stepPx = width * 0.42 * curSpeed * dt
      scanX += stepPx
      phase += dt * 1.1 * curSpeed
      if (scanX > width) {
        scanX = 0
        trail.length = 0
      }

      const sample = ecgSample(phase)
      const midY = height * 0.56
      const y = midY + sample * (height * 0.42 * curAmp)
      trail.push({ x: scanX, y })
      if (trail.length > 75) trail.shift()

      // Chispas en picos energéticos
      if (Math.abs(sample) > 0.72 && sparks.length < 18) {
        sparks.push({
          x: scanX,
          y,
          vx: (Math.random() - 0.5) * 32,
          vy: -12 - Math.random() * 28,
          life: 1,
        })
      }

      ctx.clearRect(0, 0, width, height)

      // Retícula médica/holográfica tenue
      ctx.strokeStyle = rgbStr(curPrimary, 0.1)
      ctx.lineWidth = 0.6
      for (let gx = 0; gx < width; gx += 18) {
        ctx.beginPath()
        ctx.moveTo(gx, 0)
        ctx.lineTo(gx, height)
        ctx.stroke()
      }
      for (let gy = 0; gy < height; gy += 14) {
        ctx.beginPath()
        ctx.moveTo(0, gy)
        ctx.lineTo(width, gy)
        ctx.stroke()
      }

      ctx.save()
      ctx.globalCompositeOperation = 'lighter'

      // Estela fosforescente en degradado
      if (trail.length > 1) {
        for (let i = 1; i < trail.length; i++) {
          const prev = trail[i - 1]
          const curr = trail[i]
          if (curr.x < prev.x) continue
          const ratio = i / trail.length
          ctx.strokeStyle = rgbStr(ratio > 0.7 ? curSecondary : curPrimary, ratio * 0.9)
          ctx.lineWidth = 1.2 + ratio * 1.4
          ctx.beginPath()
          ctx.moveTo(prev.x, prev.y)
          ctx.lineTo(curr.x, curr.y)
          ctx.stroke()
        }
      }

      // Cabezal luminoso con halo radial
      const headGrad = ctx.createRadialGradient(scanX, y, 0.5, scanX, y, 10)
      headGrad.addColorStop(0, 'rgba(255,255,255,1)')
      headGrad.addColorStop(0.35, rgbStr(curSecondary, 0.9))
      headGrad.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = headGrad
      ctx.beginPath()
      ctx.arc(scanX, y, 10, 0, Math.PI * 2)
      ctx.fill()

      // Micro-partículas chispeantes en los picos
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i]
        sp.x += sp.vx * dt
        sp.y += sp.vy * dt
        sp.life -= dt * 2.2
        if (sp.life <= 0) {
          sparks.splice(i, 1)
          continue
        }
        ctx.fillStyle = rgbStr(curAccent, sp.life * 0.9)
        ctx.beginPath()
        ctx.arc(sp.x, sp.y, 1.4, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.restore()
      animationFrameId = requestAnimationFrame(renderEcg)
    }

    animationFrameId = requestAnimationFrame(renderEcg)

    return () => {
      cancelAnimationFrame(animationFrameId)
      resizeObserver.disconnect()
    }
  }, [])

  // 2. Globo Holográfico 3D Proyectado en Canvas 2D (60fps + depth-attenuation + baliza Colombia)
  useEffect(() => {
    const wrap = globeWrapRef.current
    const canvas = globeCanvasRef.current
    if (!wrap || !canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let size = 124
    const resize = () => {
      const rect = wrap.getBoundingClientRect()
      size = Math.max(100, Math.floor(Math.min(rect.width, rect.height)))
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.floor(size * dpr)
      canvas.height = Math.floor(size * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(wrap)

    // Nodos simulando masas continentales en coordenadas esféricas (lat, lon)
    const landNodes = Array.from({ length: 84 }, (_, i) => {
      const lat = Math.asin(2 * ((i * 0.6180339) % 1) - 1) * 0.85
      const lon = (i * 2.39996) % (Math.PI * 2)
      return { lat, lon }
    })

    const curPrimary: [number, number, number] = [...HOLO_STATE_THEMES[statusRef.current].primaryRgb]
    const curSecondary: [number, number, number] = [...HOLO_STATE_THEMES[statusRef.current].secondaryRgb]
    const curAccent: [number, number, number] = [...HOLO_STATE_THEMES[statusRef.current].accentRgb]

    let rotY = 0
    let lastTime = performance.now()
    let animationFrameId = 0

    const renderGlobe = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now

      const st = statusRef.current
      const tTheme = HOLO_STATE_THEMES[st]
      const smooth = 1 - Math.exp(-5 * dt)

      for (let i = 0; i < 3; i++) {
        curPrimary[i] = lerp(curPrimary[i], tTheme.primaryRgb[i], smooth)
        curSecondary[i] = lerp(curSecondary[i], tTheme.secondaryRgb[i], smooth)
        curAccent[i] = lerp(curAccent[i], tTheme.accentRgb[i], smooth)
      }

      const rotSpeed = st === 'thinking' || st === 'running_skill' ? 0.65 : 0.28
      rotY += dt * rotSpeed

      ctx.clearRect(0, 0, size, size)
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'

      const cx = size / 2
      const cy = size / 2
      const r = size * 0.36

      // Halo atmosférico radial
      const halo = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.4)
      halo.addColorStop(0, rgbStr(curPrimary, 0.24))
      halo.addColorStop(0.65, rgbStr(curSecondary, 0.14))
      halo.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = halo
      ctx.beginPath()
      ctx.arc(cx, cy, r * 1.4, 0, Math.PI * 2)
      ctx.fill()

      // Anillo orbital fino inclinado
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(-0.34)
      ctx.strokeStyle = rgbStr(curAccent, 0.42)
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.ellipse(0, 0, r * 1.28, r * 0.34, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()

      // Paralelos 3D
      for (let l = -2; l <= 2; l++) {
        const lat = (l / 3) * (Math.PI / 2)
        const ly = cy + Math.sin(lat) * r
        const lr = Math.cos(lat) * r
        ctx.strokeStyle = rgbStr(curPrimary, 0.28)
        ctx.lineWidth = 0.85
        ctx.beginPath()
        ctx.ellipse(cx, ly, lr, lr * 0.24, 0, 0, Math.PI * 2)
        ctx.stroke()
      }

      // Meridianos 3D rotando
      for (let m = 0; m < 6; m++) {
        const a = (m / 6) * Math.PI + rotY
        const rx = Math.abs(Math.cos(a)) * r
        ctx.strokeStyle = rgbStr(curSecondary, 0.2 + Math.abs(Math.sin(a)) * 0.25)
        ctx.lineWidth = 0.85
        ctx.beginPath()
        ctx.ellipse(cx, cy, Math.max(1.5, rx), r, 0, 0, Math.PI * 2)
        ctx.stroke()
      }

      // Malla de puntos continentales con z-attenuation
      for (const node of landNodes) {
        const lon = node.lon + rotY
        const cosLat = Math.cos(node.lat)
        const x3 = cosLat * Math.sin(lon)
        const y3 = Math.sin(node.lat)
        const z3 = cosLat * Math.cos(lon)

        const depth = (z3 + 1) * 0.5 // 0 (atrás) .. 1 (frente)
        const px = cx + x3 * r
        const py = cy + y3 * r
        const alpha = 0.1 + depth * 0.78
        ctx.fillStyle = rgbStr(depth > 0.6 ? curSecondary : curPrimary, alpha)
        ctx.beginPath()
        ctx.arc(px, py, 0.9 + depth * 0.9, 0, Math.PI * 2)
        ctx.fill()
      }

      // Borde luminoso del globo
      ctx.strokeStyle = rgbStr(curSecondary, 0.55)
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.stroke()

      // Baliza pulsante brillante marcando Colombia (~4.7°N, -74°W)
      const colLat = -0.08
      const colLon = -1.1 + rotY
      const bx3 = Math.cos(colLat) * Math.sin(colLon)
      const by3 = Math.sin(colLat)
      const bz3 = Math.cos(colLat) * Math.cos(colLon)
      if (bz3 > -0.15) {
        const bx = cx + bx3 * r
        const by = cy + by3 * r
        const pulse = 5 + Math.sin(now * 0.006) * 3
        const beaconGrad = ctx.createRadialGradient(bx, by, 0.5, bx, by, pulse)
        beaconGrad.addColorStop(0, 'rgba(255,255,255,1)')
        beaconGrad.addColorStop(0.45, rgbStr(curSecondary, 0.95))
        beaconGrad.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = beaconGrad
        ctx.beginPath()
        ctx.arc(bx, by, pulse, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.restore()
      animationFrameId = requestAnimationFrame(renderGlobe)
    }

    animationFrameId = requestAnimationFrame(renderGlobe)

    return () => {
      cancelAnimationFrame(animationFrameId)
      resizeObserver.disconnect()
    }
  }, [])

  return (
    <aside className="holo-glass-3d holo-tilt-left rounded-xl p-4 flex flex-col justify-between gap-2.5 h-full min-h-0 overflow-y-auto">
      {/* Cabecera de estado */}
      <div>
        <div className="flex items-center gap-2">
          <motion.span
            className="w-2.5 h-2.5 rounded-full transition-colors duration-700"
            style={{
              backgroundColor: isConnected ? theme.secondary : '#fbbf24',
              boxShadow: `0 0 12px ${isConnected ? theme.glow : 'rgba(251,191,36,0.9)'}`,
            }}
            animate={{ opacity: [0.55, 1, 0.55] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
          />
          <h2
            className="font-display text-xs tracking-[0.22em] uppercase transition-colors duration-700"
            style={{ color: theme.secondary }}
          >
            SISTEMA ACTIVO
          </h2>
        </div>
        <p className="mt-1 font-mono-tech text-[11px] text-slate-300/85">
          {STATUS_SUBTITLES[agentStatus]}
        </p>

        {/* Monitor ECG Holográfico Canvas 2D */}
        <div
          ref={ecgWrapRef}
          className="mt-3 h-14 rounded-lg bg-slate-950/65 overflow-hidden border transition-colors duration-700"
          style={{ borderColor: theme.border }}
        >
          <canvas
            ref={ecgCanvasRef}
            className="w-full h-full block"
            aria-label="Monitor de signos vitales de GÉNESIS"
          />
        </div>
      </div>

      {/* Globo Holográfico 3D Canvas 2D */}
      <div className="flex flex-col items-center justify-center shrink-0">
        <div
          ref={globeWrapRef}
          className="w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center"
        >
          <canvas
            ref={globeCanvasRef}
            className="w-full h-full block"
            aria-label="Globo holográfico 3D Colombia UTC-5"
          />
        </div>
        <div
          className="flex items-center gap-1.5 font-mono-tech text-[10px] tracking-[0.2em] uppercase transition-colors duration-700"
          style={{ color: theme.secondary }}
        >
          <Globe className="w-3 h-3" />
          <span>Colombia • UTC-5</span>
        </div>
      </div>

      {/* Métricas proyectadas con gradiente y glow neón */}
      <div className="space-y-2.5 font-mono-tech text-[11px]">
        <div>
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span>ENLACE WS</span>
            <span
              className="transition-colors duration-700"
              style={{ color: isConnected ? theme.secondary : '#fbbf24' }}
            >
              {connectionState.toUpperCase()}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-900/90 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: isConnected ? '100%' : '35%',
                background: isConnected
                  ? `linear-gradient(90deg, ${theme.primary}, ${theme.secondary})`
                  : '#fbbf24',
                boxShadow: `0 0 10px ${isConnected ? theme.glow : 'rgba(251,191,36,0.7)'}`,
              }}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span>NÚCLEO</span>
            <span className="text-slate-200 uppercase">{envLabel}</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-900/90 overflow-hidden">
            <div
              className="h-full w-4/5 rounded-full transition-all duration-700"
              style={{
                background: `linear-gradient(90deg, ${theme.primary}, ${theme.secondary})`,
                boxShadow: `0 0 10px ${theme.glow}`,
              }}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span>EVENTOS</span>
            <span style={{ color: theme.secondary }}>{entries.length}</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-900/90 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${eventFill}%`,
                background: `linear-gradient(90deg, ${theme.primary}, ${theme.secondary})`,
                boxShadow: `0 0 10px ${theme.glow}`,
              }}
            />
          </div>
        </div>

        {/* Sección CUOTA GROQ (TPM) */}
        <div className="pt-1.5 border-t border-cyan-500/15">
          <div className="flex items-center justify-between gap-2 text-slate-400 mb-1">
            <span className="tracking-wider">CUOTA GROQ (TPM)</span>
            <span className="text-[10px] text-cyan-200/85 truncate">
              {rateLimit?.hasData ? rateLimit.shortModel : '—'}
            </span>
          </div>

          {!rateLimit?.hasData ? (
            <p className="text-[10px] text-slate-500">En espera de actividad</p>
          ) : (
            (() => {
              const pct = rateLimit.percent ?? 100
              const barStyle =
                rateLimit.status === 'critical'
                  ? {
                      background: 'linear-gradient(90deg, #e11d48, #fb7185)',
                      boxShadow: '0 0 10px rgba(244,63,94,0.65)',
                    }
                  : rateLimit.status === 'warn'
                    ? {
                        background: 'linear-gradient(90deg, #d97706, #fbbf24)',
                        boxShadow: '0 0 10px rgba(251,191,36,0.55)',
                      }
                    : {
                        background: `linear-gradient(90deg, ${theme.primary}, ${theme.secondary})`,
                        boxShadow: `0 0 10px ${theme.glow}`,
                      }

              const remStr =
                rateLimit.remainingTokens != null
                  ? rateLimit.remainingTokens.toLocaleString('en-US')
                  : '--'
              const limStr =
                rateLimit.limitTokens != null
                  ? rateLimit.limitTokens.toLocaleString('en-US')
                  : '--'

              return (
                <>
                  <div className="h-1.5 rounded-full bg-slate-900/90 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(3, pct)}%`,
                        ...barStyle,
                      }}
                    />
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[10px]">
                    <span className="text-slate-300">
                      {remStr} / {limStr}
                    </span>
                    <span
                      className={
                        rateLimit.isRecharged
                          ? 'text-cyan-300'
                          : rateLimit.status === 'critical'
                            ? 'text-rose-300'
                            : rateLimit.status === 'warn'
                              ? 'text-amber-300'
                              : 'text-slate-400'
                      }
                    >
                      {rateLimit.isRecharged
                        ? 'Cupo listo'
                        : `Recarga en ${rateLimit.secondsLeft}s`}
                    </span>
                  </div>
                </>
              )
            })()
          )}
        </div>

        {activeSkill && (
          <div className="pt-1 flex items-center gap-1.5 px-2.5 py-1 rounded border border-amber-400/50 bg-amber-500/15 text-amber-300 text-[10px] tracking-wider shadow-[0_0_12px_rgba(245,158,11,0.3)]">
            <Sparkles className="w-3 h-3 shrink-0" />
            <span className="truncate">SKILL: {activeSkill}</span>
          </div>
        )}
      </div>
    </aside>
  )
}
