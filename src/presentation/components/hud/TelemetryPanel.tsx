import { AnimatePresence, motion } from 'framer-motion'
import { Activity, Radio, Sparkles } from 'lucide-react'
import type {
  AgentStatus,
  ConnectionState,
  TelemetryEntry,
} from '../../../domain/entities/agent'

export interface TelemetryPanelProps {
  entries: TelemetryEntry[]
  activeSkill: string | null
  agentStatus: AgentStatus
  connectionState: ConnectionState
}

const STATUS_BADGE_CLASSES: Record<AgentStatus, string> = {
  idle: 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300',
  listening: 'border-teal-400/45 bg-teal-500/15 text-teal-300',
  thinking: 'border-indigo-400/40 bg-indigo-500/15 text-indigo-300',
  running_skill: 'border-amber-400/45 bg-amber-500/15 text-amber-300',
  speaking: 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300',
  error: 'border-rose-500/45 bg-rose-500/15 text-rose-300',
}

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

export function TelemetryPanel({
  entries,
  activeSkill,
  agentStatus,
  connectionState,
}: TelemetryPanelProps) {
  return (
    <section className="hud-panel hud-corners p-4 flex flex-col h-full min-h-[260px] lg:min-h-0 overflow-hidden">
      {/* Encabezado táctico */}
      <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2.5 shrink-0">
        <div className="flex items-center gap-2 text-cyan-300">
          <Activity className="w-4 h-4 shrink-0" />
          <h2 className="font-display text-xs tracking-[0.18em] uppercase">
            TELEMETRÍA // EVENTOS
          </h2>
        </div>
        <span className="font-mono-tech text-[11px] px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/25 text-cyan-300">
          {entries.length}
        </span>
      </div>

      {/* Tarjeta de Skill Activa */}
      <AnimatePresence>
        {activeSkill && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="mt-3 shrink-0 rounded border border-amber-400/45 bg-amber-500/10 px-3 py-2 flex items-center gap-2 text-amber-300 font-mono-tech text-xs shadow-[0_0_16px_rgba(245,158,11,0.14)]"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0 animate-pulse" />
            <span className="truncate">EJECUTANDO: {activeSkill}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Feed de eventos con scroll interno */}
      <div className="mt-3 flex-1 min-h-0 overflow-y-auto pr-1 space-y-2">
        {entries.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-8 px-2 text-slate-500">
            <Radio className="w-5 h-5 mb-2 text-cyan-500/40" />
            <p className="font-mono-tech text-[11px] tracking-widest uppercase">
              ESPERANDO SEÑALES DEL NÚCLEO...
            </p>
            <p className="font-mono-tech text-[10px] text-slate-600 mt-1 uppercase">
              LINK: {connectionState} · CORE: {agentStatus}
            </p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {entries.map((entry) => (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="rounded border border-cyan-500/15 bg-slate-950/60 px-2.5 py-2 space-y-1"
              >
                <div className="flex items-center justify-between gap-2 font-mono-tech text-[10px]">
                  <span
                    className={`px-1.5 py-0.5 rounded border uppercase tracking-wider ${STATUS_BADGE_CLASSES[entry.status]}`}
                  >
                    {entry.event}
                  </span>
                  <span className="text-slate-500">{formatTime(entry.timestamp)}</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed break-words">
                  {entry.detail}
                </p>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </section>
  )
}
