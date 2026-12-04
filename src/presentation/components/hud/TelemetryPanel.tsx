import { motion } from 'framer-motion'
import { Globe, Sparkles } from 'lucide-react'
import type {
  AgentStatus,
  ConnectionState,
  SystemHealth,
  TelemetryEntry,
} from '../../../domain/entities/agent'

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
  const isActive =
    agentStatus === 'listening' ||
    agentStatus === 'thinking' ||
    agentStatus === 'running_skill' ||
    agentStatus === 'speaking'

  const isConnected = connectionState === 'connected'
  const waveDuration = isActive ? 1.4 : 3.2
  const envLabel = systemHealth?.environment ?? 'development'
  const eventFill = Math.min(100, Math.max(12, entries.length * 4))

  return (
    <aside className="holo-glass-3d holo-tilt-left rounded-xl p-4 flex flex-col justify-between gap-4 h-full min-h-[280px] lg:min-h-0 overflow-hidden">
      {/* Cabecera de estado */}
      <div>
        <div className="flex items-center gap-2">
          <motion.span
            className={`w-2.5 h-2.5 rounded-full ${
              isConnected
                ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)]'
                : 'bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.9)]'
            }`}
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
          />
          <h2 className="font-display text-xs tracking-[0.22em] text-cyan-200 uppercase">
            SISTEMA ACTIVO
          </h2>
        </div>
        <p className="mt-1 font-mono-tech text-[11px] text-cyan-300/75">
          {STATUS_SUBTITLES[agentStatus]}
        </p>

        {/* Onda de señal en vivo (ECG / señal neuronal) */}
        <div className="mt-3 rounded-lg border border-cyan-500/20 bg-slate-950/55 px-2.5 py-2 overflow-hidden">
          <svg
            viewBox="0 0 240 44"
            className="w-full h-10 overflow-visible"
            aria-hidden="true"
          >
            <path
              d="M0 22 L45 22 L56 14 L64 30 L74 6 L84 36 L94 22 L138 22 L148 16 L156 28 L166 10 L176 34 L186 22 L240 22"
              fill="none"
              stroke="rgba(34, 211, 238, 0.16)"
              strokeWidth="1.5"
            />
            <motion.path
              d="M0 22 L45 22 L56 14 L64 30 L74 6 L84 36 L94 22 L138 22 L148 16 L156 28 L166 10 L176 34 L186 22 L240 22"
              fill="none"
              stroke={agentStatus === 'running_skill' ? '#fbbf24' : '#22d3ee'}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="90 260"
              animate={{ strokeDashoffset: [350, 0] }}
              transition={{
                duration: waveDuration,
                repeat: Infinity,
                ease: 'linear',
              }}
            />
          </svg>
        </div>
      </div>

      {/* Globo Holográfico 3D ligero */}
      <div className="flex flex-col items-center justify-center py-1">
        <div className="relative w-28 h-28 flex items-center justify-center">
          <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
            <circle
              cx="60"
              cy="60"
              r="46"
              fill="rgba(6, 182, 212, 0.06)"
              stroke="rgba(34, 211, 238, 0.45)"
              strokeWidth="1.2"
            />
            {/* Latitudes */}
            <ellipse cx="60" cy="60" rx="46" ry="14" fill="none" stroke="rgba(34, 211, 238, 0.25)" strokeWidth="0.9" />
            <ellipse cx="60" cy="40" rx="40" ry="10" fill="none" stroke="rgba(34, 211, 238, 0.2)" strokeWidth="0.8" />
            <ellipse cx="60" cy="80" rx="40" ry="10" fill="none" stroke="rgba(34, 211, 238, 0.2)" strokeWidth="0.8" />

            {/* Meridianos girando */}
            <motion.g
              style={{ originX: '60px', originY: '60px' }}
              animate={{ rotate: 360 }}
              transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
            >
              <ellipse cx="60" cy="60" rx="18" ry="46" fill="none" stroke="rgba(56, 189, 248, 0.35)" strokeWidth="0.9" />
              <ellipse cx="60" cy="60" rx="34" ry="46" fill="none" stroke="rgba(56, 189, 248, 0.22)" strokeWidth="0.8" />
            </motion.g>

            {/* Punto luminoso ubicación Colombia */}
            <motion.circle
              cx="46"
              cy="64"
              r="3.2"
              fill="#34d399"
              animate={{ r: [2.8, 4.5, 2.8], opacity: [0.7, 1, 0.7] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            />
          </svg>
        </div>
        <div className="flex items-center gap-1.5 font-mono-tech text-[10px] tracking-[0.18em] text-cyan-300/80 uppercase">
          <Globe className="w-3 h-3 text-emerald-400" />
          <span>Colombia • UTC-5</span>
        </div>
      </div>

      {/* Métricas limpias del sistema */}
      <div className="space-y-2.5 font-mono-tech text-[11px]">
        <div>
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span>ENLACE WS</span>
            <span className={isConnected ? 'text-emerald-300' : 'text-amber-300'}>
              {connectionState.toUpperCase()}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-900/90 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isConnected
                  ? 'w-full bg-gradient-to-r from-cyan-400 to-emerald-400'
                  : 'w-1/3 bg-amber-400'
              }`}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span>NÚCLEO</span>
            <span className="text-cyan-200 uppercase">{envLabel}</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-900/90 overflow-hidden">
            <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-sky-500 to-cyan-300" />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span>EVENTOS</span>
            <span className="text-cyan-300">{entries.length}</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-900/90 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-sky-300 transition-all duration-300"
              style={{ width: `${eventFill}%` }}
            />
          </div>
        </div>

        {activeSkill && (
          <div className="pt-1 flex items-center gap-1.5 px-2.5 py-1 rounded border border-amber-400/45 bg-amber-500/15 text-amber-300 text-[10px] tracking-wider">
            <Sparkles className="w-3 h-3 shrink-0" />
            <span className="truncate">SKILL: {activeSkill}</span>
          </div>
        )}
      </div>
    </aside>
  )
}
