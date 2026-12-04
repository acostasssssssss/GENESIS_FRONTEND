import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { Sparkles, WifiOff } from 'lucide-react'
import type {
  AgentStatus,
  ConnectionState,
} from '../../../domain/entities/agent'

export interface HoloCoreProps {
  status: AgentStatus
  connectionState: ConnectionState
  activeSkill: string | null
}

interface HoloPalette {
  primaryRgb: [number, number, number]
  secondaryRgb: [number, number, number]
  hex: string
  orbitSpeed: number
  pulseSpeed: number
  energy: number
  waveMode: 'none' | 'inward' | 'outward' | 'alert'
}

const PALETTES: Record<AgentStatus, HoloPalette> = {
  idle: {
    primaryRgb: [14, 165, 233],
    secondaryRgb: [34, 211, 238],
    hex: '#22d3ee',
    orbitSpeed: 0.45,
    pulseSpeed: 1.4,
    energy: 0.65,
    waveMode: 'none',
  },
  listening: {
    primaryRgb: [6, 182, 212],
    secondaryRgb: [45, 212, 191],
    hex: '#2dd4bf',
    orbitSpeed: 0.85,
    pulseSpeed: 2.2,
    energy: 0.9,
    waveMode: 'inward',
  },
  thinking: {
    primaryRgb: [56, 189, 248],
    secondaryRgb: [129, 140, 248],
    hex: '#818cf8',
    orbitSpeed: 1.75,
    pulseSpeed: 3.4,
    energy: 1.05,
    waveMode: 'none',
  },
  running_skill: {
    primaryRgb: [245, 158, 11],
    secondaryRgb: [251, 191, 36],
    hex: '#fbbf24',
    orbitSpeed: 2.0,
    pulseSpeed: 3.0,
    energy: 1.1,
    waveMode: 'none',
  },
  speaking: {
    primaryRgb: [34, 211, 238],
    secondaryRgb: [52, 211, 153],
    hex: '#34d399',
    orbitSpeed: 1.15,
    pulseSpeed: 3.2,
    energy: 1.15,
    waveMode: 'outward',
  },
  error: {
    primaryRgb: [244, 63, 94],
    secondaryRgb: [251, 113, 133],
    hex: '#f43f5e',
    orbitSpeed: 0.7,
    pulseSpeed: 4.0,
    energy: 1.0,
    waveMode: 'alert',
  },
}

const PHASES: { key: AgentStatus; label: string }[] = [
  { key: 'idle', label: 'ESPERANDO' },
  { key: 'listening', label: 'ESCUCHANDO' },
  { key: 'thinking', label: 'ANALIZANDO' },
  { key: 'running_skill', label: 'EJECUTANDO' },
  { key: 'speaking', label: 'RESPONDIENDO' },
]

interface Particle {
  angle: number
  radius: number
  yOffset: number
  speed: number
  size: number
  alpha: number
}

function rgba(rgb: [number, number, number], alpha: number): string {
  return `rgba(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}, ${alpha})`
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function HoloCore({
  status,
  connectionState,
  activeSkill,
}: HoloCoreProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const statusRef = useRef<AgentStatus>(status)
  statusRef.current = status

  const palette = PALETTES[status]
  const isConnected = connectionState === 'connected'

  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = 320
    let height = 320
    let animationFrameId = 0

    const resize = () => {
      const rect = container.getBoundingClientRect()
      width = Math.max(220, Math.floor(rect.width))
      height = Math.max(220, Math.floor(rect.height))
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(container)

    // Partículas holográficas flotantes
    const particles: Particle[] = Array.from({ length: 42 }, (_, i) => ({
      angle: (i / 42) * Math.PI * 2 + Math.random() * 0.4,
      radius: 0.28 + Math.random() * 0.19,
      yOffset: (Math.random() - 0.5) * 0.48,
      speed: (0.15 + Math.random() * 0.35) * (i % 2 === 0 ? 1 : -1),
      size: 1 + Math.random() * 1.8,
      alpha: 0.25 + Math.random() * 0.55,
    }))

    // Estado interpolado para transiciones suaves de color/velocidad
    const currentPrimary: [number, number, number] = [...PALETTES[statusRef.current].primaryRgb]
    const currentSecondary: [number, number, number] = [...PALETTES[statusRef.current].secondaryRgb]
    let currentOrbitSpeed = PALETTES[statusRef.current].orbitSpeed
    let currentEnergy = PALETTES[statusRef.current].energy
    let phaseTime = 0
    let lastTimestamp = performance.now()

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTimestamp) / 1000)
      lastTimestamp = now

      const target = PALETTES[statusRef.current]
      const smooth = Math.min(1, dt * 4.5)

      for (let i = 0; i < 3; i++) {
        currentPrimary[i] = lerp(currentPrimary[i], target.primaryRgb[i], smooth)
        currentSecondary[i] = lerp(currentSecondary[i], target.secondaryRgb[i], smooth)
      }
      currentOrbitSpeed = lerp(currentOrbitSpeed, target.orbitSpeed, smooth)
      currentEnergy = lerp(currentEnergy, target.energy, smooth)
      phaseTime += dt * currentOrbitSpeed

      ctx.clearRect(0, 0, width, height)
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'

      const cx = width / 2
      const cy = height / 2
      const baseR = Math.min(width, height) * 0.28
      const pulse = 1 + Math.sin(now * 0.001 * target.pulseSpeed) * 0.045 * currentEnergy
      const sphereR = baseR * pulse

      // 1. Resplandor volumétrico central
      const coreGlow = ctx.createRadialGradient(cx, cy, sphereR * 0.08, cx, cy, sphereR * 1.9)
      coreGlow.addColorStop(0, rgba(currentSecondary, 0.42 * currentEnergy))
      coreGlow.addColorStop(0.35, rgba(currentPrimary, 0.24 * currentEnergy))
      coreGlow.addColorStop(0.75, rgba(currentPrimary, 0.06))
      coreGlow.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = coreGlow
      ctx.beginPath()
      ctx.arc(cx, cy, sphereR * 1.9, 0, Math.PI * 2)
      ctx.fill()

      // 2. Esfera energética 3D (meridianos + paralelos rotando)
      const meridianCount = 9
      for (let m = 0; m < meridianCount; m++) {
        const angle = (m / meridianCount) * Math.PI + phaseTime * 0.65
        const rx = Math.abs(Math.cos(angle)) * sphereR
        ctx.strokeStyle = rgba(
          m % 2 === 0 ? currentPrimary : currentSecondary,
          0.16 + Math.abs(Math.sin(angle)) * 0.22,
        )
        ctx.lineWidth = 1.1
        ctx.beginPath()
        ctx.ellipse(cx, cy, Math.max(2, rx), sphereR, 0, 0, Math.PI * 2)
        ctx.stroke()
      }

      const latCount = 5
      for (let l = 1; l <= latCount; l++) {
        const ratio = (l / (latCount + 1)) * 2 - 1
        const y = cy + ratio * sphereR * 0.88
        const rLat = Math.sqrt(Math.max(0, 1 - ratio * ratio)) * sphereR
        ctx.strokeStyle = rgba(currentSecondary, 0.16)
        ctx.lineWidth = 0.9
        ctx.beginPath()
        ctx.ellipse(cx, cy + (y - cy), rLat, rLat * 0.26, 0, 0, Math.PI * 2)
        ctx.stroke()
      }

      // Borde exterior de la esfera
      ctx.strokeStyle = rgba(currentSecondary, 0.55)
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.arc(cx, cy, sphereR, 0, Math.PI * 2)
      ctx.stroke()

      // 3. Tres órbitas elípticas inclinadas en 3D con destellos
      const orbits = [
        { rx: sphereR * 1.52, ry: sphereR * 0.44, tilt: -0.38, speed: 1.15, offset: 0 },
        { rx: sphereR * 1.38, ry: sphereR * 0.48, tilt: 0.46, speed: -0.95, offset: 2.1 },
        { rx: sphereR * 1.64, ry: sphereR * 0.36, tilt: 0.08, speed: 0.72, offset: 4.2 },
      ]

      orbits.forEach((orb, idx) => {
        ctx.save()
        ctx.translate(cx, cy)
        ctx.rotate(orb.tilt)

        ctx.strokeStyle = rgba(idx === 1 ? currentSecondary : currentPrimary, 0.34)
        ctx.lineWidth = 1.25
        ctx.beginPath()
        ctx.ellipse(0, 0, orb.rx, orb.ry, 0, 0, Math.PI * 2)
        ctx.stroke()

        // Destello orbital recorriendo la elipse
        const t = phaseTime * orb.speed * 1.8 + orb.offset
        const px = Math.cos(t) * orb.rx
        const py = Math.sin(t) * orb.ry
        const sparkGrad = ctx.createRadialGradient(px, py, 0.5, px, py, 10)
        sparkGrad.addColorStop(0, 'rgba(255,255,255,0.95)')
        sparkGrad.addColorStop(0.4, rgba(currentSecondary, 0.8))
        sparkGrad.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = sparkGrad
        ctx.beginPath()
        ctx.arc(px, py, 10, 0, Math.PI * 2)
        ctx.fill()

        ctx.restore()
      })

      // 4. Ondas concéntricas según estado (listening / speaking / error)
      if (target.waveMode !== 'none') {
        const waveCount = 3
        for (let w = 0; w < waveCount; w++) {
          const cycle = ((now * 0.00075 * target.pulseSpeed + w / waveCount) % 1)
          const progress = target.waveMode === 'inward' ? 1 - cycle : cycle
          const wr = sphereR * (0.95 + progress * 0.85)
          const wa = (1 - cycle) * 0.38
          ctx.strokeStyle = rgba(currentSecondary, wa)
          ctx.lineWidth = target.waveMode === 'alert' ? 2 : 1.4
          ctx.beginPath()
          ctx.arc(cx, cy, wr, 0, Math.PI * 2)
          ctx.stroke()
        }
      }

      // 5. Partículas holográficas flotando
      const minDim = Math.min(width, height)
      for (const p of particles) {
        p.angle += dt * p.speed * (0.6 + currentOrbitSpeed * 0.5)
        const px = cx + Math.cos(p.angle) * p.radius * minDim
        const py =
          cy +
          Math.sin(p.angle) * p.radius * minDim * 0.55 +
          p.yOffset * minDim * 0.35
        ctx.fillStyle = rgba(currentSecondary, p.alpha * currentEnergy)
        ctx.beginPath()
        ctx.arc(px, py, p.size, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.restore()
      animationFrameId = requestAnimationFrame(render)
    }

    animationFrameId = requestAnimationFrame(render)

    return () => {
      cancelAnimationFrame(animationFrameId)
      resizeObserver.disconnect()
    }
  }, [])

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-between py-2 sm:py-4 select-none transition-opacity duration-500 ${
        isConnected ? 'opacity-100' : 'opacity-60'
      }`}
    >
      {/* Capa 1A: Proyector superior holográfico */}
      <div className="pointer-events-none relative flex flex-col items-center shrink-0">
        <div
          className="w-36 sm:w-44 h-5 rounded-full border border-cyan-400/35 shadow-[0_0_24px_rgba(34,211,238,0.28)]"
          style={{ transform: 'perspective(260px) rotateX(74deg)' }}
        />
        <div className="w-24 h-6 -mt-2 bg-gradient-to-b from-cyan-400/20 to-transparent blur-md" />
      </div>

      {/* Capa 2 + 3: Esfera Canvas 2D + Emblema Hexagonal G perfectamente centrado */}
      <div className="relative flex-1 min-h-0 w-full flex items-center justify-center">
        {/* Haz volumétrico subiendo desde el pedestal */}
        <div className="holo-beam pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 w-56 sm:w-72 h-4/5 opacity-80" />

        <div
          ref={containerRef}
          className="relative w-[270px] h-[270px] sm:w-[340px] sm:h-[340px] max-w-full max-h-full flex items-center justify-center"
        >
          <canvas ref={canvasRef} className="w-full h-full block" />

          {/* Emblema Central Hexagonal G */}
          <motion.div
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
            animate={{ scale: [0.96, 1.04, 0.96], opacity: [0.88, 1, 0.88] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
          >
            <svg
              viewBox="0 0 100 100"
              className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-[0_0_16px_rgba(34,211,238,0.85)]"
              aria-hidden="true"
            >
              <polygon
                points="50,6 88,28 88,72 50,94 12,72 12,28"
                fill="rgba(2, 12, 32, 0.62)"
                stroke={palette.hex}
                strokeWidth="2.4"
              />
              <polygon
                points="50,14 81,32 81,68 50,86 19,68 19,32"
                fill="none"
                stroke={palette.hex}
                strokeOpacity="0.45"
                strokeWidth="1"
              />
              <text
                x="50"
                y="62"
                textAnchor="middle"
                fill="#e0f2fe"
                className="font-display font-bold"
                style={{ fontSize: '36px' }}
              >
                G
              </text>
            </svg>
          </motion.div>

          {/* Indicador de enlace si no está conectado */}
          {!isConnected && (
            <div className="absolute bottom-3 z-20 flex items-center gap-1.5 px-2.5 py-1 rounded border border-cyan-500/35 bg-slate-950/85 text-slate-300 font-mono-tech text-[10px] tracking-widest uppercase">
              <WifiOff className="w-3 h-3 text-amber-400" />
              <span>
                {connectionState === 'reconnecting'
                  ? 'RECONECTANDO...'
                  : 'ENLACE EN ESPERA'}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Capa 1B + Identidad Inferior + Barra de 5 Fases */}
      <div className="relative z-10 flex flex-col items-center shrink-0 w-full">
        {/* Identidad G É N E S I S */}
        <h2
          className="font-display holo-glow-text text-lg sm:text-2xl font-bold tracking-[0.42em] text-cyan-100 uppercase pl-[0.42em]"
        >
          GÉNESIS
        </h2>

        {activeSkill ? (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-1.5 flex items-center gap-1.5 px-3 py-0.5 rounded-full border border-amber-400/50 bg-amber-500/15 text-amber-300 font-mono-tech text-[11px] tracking-wider"
          >
            <Sparkles className="w-3 h-3" />
            <span>SKILL // {activeSkill}</span>
          </motion.div>
        ) : (
          <p className="mt-1 font-mono-tech text-[10px] sm:text-[11px] tracking-[0.28em] text-cyan-300/75 uppercase">
            TU ASISTENTE VIRTUAL
          </p>
        )}

        {/* Pedestal holográfico 3D */}
        <div className="pointer-events-none relative mt-2 flex items-center justify-center w-56 sm:w-64 h-10">
          <div
            className="absolute w-52 sm:w-60 h-14 rounded-full border-2 border-cyan-400/50 shadow-[0_0_28px_rgba(34,211,238,0.45),inset_0_0_18px_rgba(34,211,238,0.3)]"
            style={{ transform: 'perspective(320px) rotateX(72deg)' }}
          />
          <div
            className="absolute w-36 sm:w-44 h-10 rounded-full border border-sky-300/60"
            style={{ transform: 'perspective(320px) rotateX(72deg)' }}
          />
          <div
            className="absolute w-20 h-5 rounded-full bg-cyan-300/65 blur-md"
            style={{ transform: 'perspective(320px) rotateX(72deg)' }}
          />
        </div>

        {/* Barra de fases minimalista */}
        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 font-mono-tech text-[10px] tracking-[0.16em]">
          {PHASES.map((phase, idx) => {
            const isActive = status === phase.key
            return (
              <div key={phase.key} className="flex items-center gap-2">
                <span
                  className={
                    isActive
                      ? 'text-cyan-200 font-semibold holo-glow-text'
                      : 'text-slate-600'
                  }
                >
                  {phase.label}
                </span>
                {idx < PHASES.length - 1 && (
                  <span className="text-slate-700">•</span>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
