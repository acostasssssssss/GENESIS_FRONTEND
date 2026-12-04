import { motion } from 'framer-motion'
import { Globe, Sparkles } from 'lucide-react'
import type {
  AgentStatus,
  ConnectionState,
  SystemHealth,
  TelemetryEntry,
} from '../../../domain/entities/agent'
import { HOLO_STATE_THEMES } from '../../theme/holoTheme'

export interface TelemetryPanelProps {
  entries: TelemetryEntry[]
  activeSkill: string | null
  agentStatus: AgentStatus
  connectionState: ConnectionState
  systemHealth?: SystemHealth | null
}

const STATUS_SUBTITLES: Record<AgentStatus, string> = {
  idle: 'En línea • Listo para asistirte',
  listening: 'Capturando señal de entrada...',
  thinking: 'Analizando solicitud...',
  running_skill: 'Ejecutando habilidad...',
  speaking: 'Transmitiendo respuesta...',
  error: 'Alerta en el núcleo del sistema',
}

export function TelemetryPanel({
  entries,
  activeSkill,
  agentStatus,
  connectionState,
  systemHealth,
}: TelemetryPanelProps) {
  const theme = HOLO_STATE_THEMES[agentStatus]
  const isActive =
    agentStatus === 'listening' ||
    agentStatus === 'thinking' ||
    agentStatus === 'running_skill' ||
    agentStatus === 'speaking'

  const isConnected = connectionState === 'connected'
  const waveDuration = isActive ? 1.3 : 3.0
  const envLabel = systemHealth?.environment ?? 'development'
  const eventFill = Math.min(100, Math.max(14, entries.length * 4))

  return (
    <aside className="holo-glass-3d holo-tilt-left rounded-xl p-4 flex flex-col justify-between gap-4 h-full min-h-[280px] lg:min-h-0 overflow-hidden">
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

        {/* Onda de señal en vivo con drop-shadow neón */}
        <div
          className="mt-3 rounded-lg bg-slate-950/60 px-2.5 py-2 overflow-hidden border transition-colors duration-700"
          style={{ borderColor: theme.border }}
        >
          <svg
            viewBox="0 0 240 44"
            className="w-full h-10 overflow-visible"
            aria-hidden="true"
          >
            <path
              d="M0 22 L45 22 L56 14 L64 30 L74 6 L84 36 L94 22 L138 22 L148 16 L156 28 L166 10 L176 34 L186 22 L240 22"
              fill="none"
              stroke={theme.primary}
              strokeOpacity="0.2"
              strokeWidth="1.5"
            />
            <motion.path
              d="M0 22 L45 22 L56 14 L64 30 L74 6 L84 36 L94 22 L138 22 L148 16 L156 28 L166 10 L176 34 L186 22 L240 22"
              fill="none"
              stroke={theme.secondary}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="92 260"
              style={{
                filter: `drop-shadow(0 0 6px ${theme.secondary})`,
              }}
              animate={{ strokeDashoffset: [352, 0] }}
              transition={{
                duration: waveDuration,
                repeat: Infinity,
                ease: 'linear',
              }}
            />
          </svg>
        </div>
      </div>

      {/* Globo Holográfico 3D con resplandor neón activo */}
      <div className="flex flex-col items-center justify-center py-1">
        <div className="relative w-28 h-28 flex items-center justify-center">
          <div
            className="pointer-events-none absolute inset-3 rounded-full blur-xl opacity-45 transition-colors duration-700"
            style={{ backgroundColor: theme.primary }}
          />
          <svg
            viewBox="0 0 120 120"
            className="relative z-10 w-full h-full"
            style={{ filter: `drop-shadow(0 0 8px ${theme.glow})` }}
            aria-hidden="true"
          >
            <circle
              cx="60"
              cy="60"
              r="46"
              fill={theme.softBg}
              stroke={theme.secondary}
              strokeOpacity="0.72"
              strokeWidth="1.4"
            />
            {/* Latitudes */}
            <ellipse cx="60" cy="60" rx="46" ry="14" fill="none" stroke={theme.secondary} strokeOpacity="0.4" strokeWidth="1" />
            <ellipse cx="60" cy="40" rx="40" ry="10" fill="none" stroke={theme.primary} strokeOpacity="0.34" strokeWidth="0.9" />
            <ellipse cx="60" cy="80" rx="40" ry="10" fill="none" stroke={theme.primary} strokeOpacity="0.34" strokeWidth="0.9" />

            {/* Meridianos girando */}
            <motion.g
              style={{ originX: '60px', originY: '60px' }}
              animate={{ rotate: 360 }}
              transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
            >
              <ellipse cx="60" cy="60" rx="18" ry="46" fill="none" stroke={theme.secondary} strokeOpacity="0.58" strokeWidth="1" />
              <ellipse cx="60" cy="60" rx="34" ry="46" fill="none" stroke={theme.primary} strokeOpacity="0.38" strokeWidth="0.9" />
            </motion.g>

            {/* Punto luminoso ubicación Colombia */}
            <motion.circle
              cx="46"
              cy="64"
              r="3.6"
              fill="#ffffff"
              style={{ filter: `drop-shadow(0 0 8px ${theme.secondary})` }}
              animate={{ r: [3, 4.8, 3], opacity: [0.75, 1, 0.75] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
            />
          </svg>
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
