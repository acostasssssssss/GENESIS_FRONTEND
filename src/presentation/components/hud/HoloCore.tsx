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

interface CoreTheme {
  primary: string
  secondary: string
  glowRgba: string
  label: string
  outerDuration: number
  midDuration: number
  innerDuration: number
  pulseScale: [number, number, number]
  pulseDuration: number
  barHeights: number[]
  barDuration: number
}

const CORE_THEMES: Record<AgentStatus, CoreTheme> = {
  idle: {
    primary: '#22d3ee',
    secondary: '#06b6d4',
    glowRgba: 'rgba(34, 211, 238, 0.24)',
    label: 'NÚCLEO EN ESPERA',
    outerDuration: 36,
    midDuration: 22,
    innerDuration: 18,
    pulseScale: [0.96, 1.03, 0.96],
    pulseDuration: 3.8,
    barHeights: [4, 7, 5, 9, 12, 9, 5, 7, 4],
    barDuration: 2.0,
  },
  thinking: {
    primary: '#38bdf8',
    secondary: '#818cf8',
    glowRgba: 'rgba(99, 102, 241, 0.34)',
    label: 'PROCESANDO INFERENCIA',
    outerDuration: 14,
    midDuration: 7,
    innerDuration: 5,
    pulseScale: [0.92, 1.1, 0.92],
    pulseDuration: 1.1,
    barHeights: [10, 18, 14, 24, 28, 24, 14, 18, 10],
    barDuration: 0.75,
  },
  running_skill: {
    primary: '#f59e0b',
    secondary: '#fbbf24',
    glowRgba: 'rgba(245, 158, 11, 0.34)',
    label: 'EJECUTANDO SKILL',
    outerDuration: 12,
    midDuration: 5.5,
    innerDuration: 4,
    pulseScale: [0.94, 1.08, 0.94],
    pulseDuration: 0.95,
    barHeights: [12, 22, 16, 26, 22, 26, 16, 22, 12],
    barDuration: 0.65,
  },
  speaking: {
    primary: '#34d399',
    secondary: '#22d3ee',
    glowRgba: 'rgba(52, 211, 153, 0.36)',
    label: 'TRANSMITIENDO RESPUESTA',
    outerDuration: 18,
    midDuration: 10,
    innerDuration: 8,
    pulseScale: [0.94, 1.12, 0.94],
    pulseDuration: 0.85,
    barHeights: [14, 28, 20, 34, 38, 34, 20, 28, 14],
    barDuration: 0.5,
  },
  error: {
    primary: '#f43f5e',
    secondary: '#fb7185',
    glowRgba: 'rgba(244, 63, 94, 0.36)',
    label: 'ALERTA DE NÚCLEO',
    outerDuration: 28,
    midDuration: 14,
    innerDuration: 10,
    pulseScale: [0.93, 1.09, 0.93],
    pulseDuration: 0.7,
    barHeights: [8, 16, 10, 20, 12, 20, 10, 16, 8],
    barDuration: 0.6,
  },
}

const ORBIT_NODES = [0, 60, 120, 180, 240, 300]

export function HoloCore({
  status,
  connectionState,
  activeSkill,
}: HoloCoreProps) {
  const theme = CORE_THEMES[status]
  const isConnected = connectionState === 'connected'
  const disconnectLabel =
    connectionState === 'reconnecting'
      ? 'RECONECTANDO...'
      : connectionState === 'connecting'
        ? 'ENLACE EN ESPERA'
        : 'ENLACE DESCONECTADO'

  return (
    <div
      className={`relative z-10 flex flex-col items-center justify-center w-full h-full select-none transition-opacity duration-500 ${
        isConnected ? 'opacity-100' : 'opacity-65'
      }`}
    >
      {/* Contenedor del Núcleo Holográfico */}
      <div className="relative flex items-center justify-center w-[260px] h-[260px] sm:w-[310px] sm:h-[310px]">
        {/* 1. Aura ambiental radial */}
        <motion.div
          className="pointer-events-none absolute inset-6 rounded-full blur-3xl"
          animate={{
            backgroundColor: theme.glowRgba,
            scale: theme.pulseScale,
          }}
          transition={{
            backgroundColor: { duration: 0.5 },
            scale: {
              duration: theme.pulseDuration,
              repeat: Infinity,
              ease: 'easeInOut',
            },
          }}
        />

        {/* SVG Holográfico */}
        <svg
          viewBox="0 0 320 320"
          className="relative z-10 w-full h-full overflow-visible"
          aria-label={`Núcleo GÉNESIS: ${theme.label}`}
        >
          <defs>
            <radialGradient id="genesis-core-grad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="35%" stopColor={theme.primary} stopOpacity="0.85" />
              <stop offset="75%" stopColor={theme.secondary} stopOpacity="0.28" />
              <stop offset="100%" stopColor={theme.secondary} stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* 2. Anillo exterior graduado */}
          <motion.g
            style={{ originX: '160px', originY: '160px' }}
            animate={{ rotate: 360 }}
            transition={{
              duration: theme.outerDuration,
              repeat: Infinity,
              ease: 'linear',
            }}
          >
            <circle
              cx="160"
              cy="160"
              r="142"
              fill="none"
              stroke={theme.primary}
              strokeOpacity="0.28"
              strokeWidth="1.5"
              strokeDasharray="4 10"
            />
            <circle
              cx="160"
              cy="160"
              r="134"
              fill="none"
              stroke={theme.primary}
              strokeOpacity="0.16"
              strokeWidth="1"
              strokeDasharray="40 24 12 24"
            />
          </motion.g>

          {/* 3. Anillo intermedio segmentado (contra-rotación) */}
          <motion.g
            style={{ originX: '160px', originY: '160px' }}
            animate={{ rotate: -360 }}
            transition={{
              duration: theme.midDuration,
              repeat: Infinity,
              ease: 'linear',
            }}
          >
            <circle
              cx="160"
              cy="160"
              r="112"
              fill="none"
              stroke={theme.primary}
              strokeOpacity="0.65"
              strokeWidth="2.5"
              strokeDasharray="58 34 22 34"
              strokeLinecap="round"
            />
            <circle
              cx="160"
              cy="160"
              r="102"
              fill="none"
              stroke={theme.secondary}
              strokeOpacity="0.35"
              strokeWidth="1.2"
              strokeDasharray="16 14"
            />
          </motion.g>

          {/* 4. Órbita de nodos neuronales */}
          <motion.g
            style={{ originX: '160px', originY: '160px' }}
            animate={{ rotate: 360 }}
            transition={{
              duration: theme.innerDuration,
              repeat: Infinity,
              ease: 'linear',
            }}
          >
            <circle
              cx="160"
              cy="160"
              r="78"
              fill="none"
              stroke={theme.primary}
              strokeOpacity="0.32"
              strokeWidth="1"
            />
            {ORBIT_NODES.map((angle) => {
              const rad = (angle * Math.PI) / 180
              const cx = 160 + 78 * Math.cos(rad)
              const cy = 160 + 78 * Math.sin(rad)
              return (
                <circle
                  key={angle}
                  cx={cx}
                  cy={cy}
                  r={angle % 120 === 0 ? 4 : 2.5}
                  fill={angle % 120 === 0 ? '#ffffff' : theme.primary}
                  opacity={angle % 120 === 0 ? 0.95 : 0.75}
                />
              )
            })}
          </motion.g>

          {/* 5. Esfera / Iris central pulsante */}
          <motion.g
            style={{ originX: '160px', originY: '160px' }}
            animate={{ scale: theme.pulseScale }}
            transition={{
              duration: theme.pulseDuration,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            <circle cx="160" cy="160" r="56" fill="url(#genesis-core-grad)" />
            <circle
              cx="160"
              cy="160"
              r="42"
              fill="none"
              stroke={theme.primary}
              strokeOpacity="0.7"
              strokeWidth="1.5"
            />
            <circle
              cx="160"
              cy="160"
              r="24"
              fill="none"
              stroke="#ffffff"
              strokeOpacity="0.55"
              strokeWidth="1"
              strokeDasharray="6 6"
            />
            <circle cx="160" cy="160" r="9" fill="#ffffff" opacity="0.92" />
          </motion.g>
        </svg>

        {/* Indicador táctico cuando el enlace WS no está conectado */}
        {!isConnected && (
          <div className="absolute bottom-2 z-20 flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-600/60 bg-slate-950/85 text-slate-300 font-mono-tech text-[10px] tracking-widest uppercase">
            <WifiOff className="w-3 h-3 text-amber-400" />
            <span>{disconnectLabel}</span>
          </div>
        )}
      </div>

      {/* Telemetría inferior integrada bajo el núcleo */}
      <div className="mt-3 flex flex-col items-center gap-3 text-center">
        <p
          className="font-display text-xs sm:text-sm font-semibold tracking-[0.26em] uppercase transition-colors duration-300"
          style={{ color: theme.primary }}
        >
          {theme.label}
        </p>

        {/* Ecualizador de 9 barras verticales */}
        <div
          className="flex items-end justify-center gap-1.5 h-10"
          aria-hidden="true"
        >
          {theme.barHeights.map((maxH, idx) => (
            <motion.span
              key={idx}
              className="w-1 rounded-full"
              style={{ backgroundColor: theme.primary }}
              animate={{
                height: [
                  Math.max(4, Math.round(maxH * 0.3)),
                  maxH,
                  Math.max(4, Math.round(maxH * 0.45)),
                ],
                opacity: [0.45, 0.95, 0.45],
              }}
              transition={{
                duration: theme.barDuration,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: idx * 0.08,
              }}
            />
          ))}
        </div>

        {/* Pill de Skill activa */}
        {activeSkill && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-1.5 px-3 py-1 rounded-full border border-amber-400/50 bg-amber-500/15 text-amber-300 font-mono-tech text-[11px] tracking-wider shadow-[0_0_16px_rgba(245,158,11,0.22)]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>SKILL // {activeSkill}</span>
          </motion.div>
        )}
      </div>
    </div>
  )
}
