import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Brain,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react'
import type {
  AgentStatus,
  ConnectionState,
  SystemHealth,
} from '../../../domain/entities/agent'
import type { VoiceOption } from '../../../domain/entities/voice'

export interface StatusHeaderProps {
  connectionState: ConnectionState
  agentStatus: AgentStatus
  activeSkill: string | null
  sessionId: string | null
  systemHealth: SystemHealth | null
  messageCount: number
  isConsoleOpen: boolean
  onToggleConsole: () => void
  memoryCount?: number
  isMemoryOpen?: boolean
  onToggleMemory?: () => void
  onReconnect: () => void
  onResetSession: () => void
  isVoiceEnabled?: boolean
  voices?: VoiceOption[]
  selectedVoice?: string
  onToggleVoiceEnabled?: () => void
  onSelectVoice?: (voiceId: string) => void
}

function formatClock(date: Date): string {
  return date.toLocaleTimeString('es-CO', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function formatDateEs(date: Date): string {
  const formatted = date.toLocaleDateString('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
  return formatted.replace('.', '')
}

function getConnectionMeta(state: ConnectionState): {
  label: string
  dotClass: string
  textClass: string
  isOnline: boolean
} {
  switch (state) {
    case 'connected':
      return {
        label: 'ONLINE',
        dotClass: 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]',
        textClass: 'text-emerald-300',
        isOnline: true,
      }
    case 'reconnecting':
      return {
        label: 'RECONECTANDO',
        dotClass: 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]',
        textClass: 'text-amber-300',
        isOnline: false,
      }
    case 'connecting':
      return {
        label: 'CONECTANDO',
        dotClass: 'bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.9)]',
        textClass: 'text-cyan-300',
        isOnline: false,
      }
    case 'disconnected':
    default:
      return {
        label: 'DESCONECTADO',
        dotClass: 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.9)]',
        textClass: 'text-rose-400',
        isOnline: false,
      }
  }
}

export function StatusHeader({
  connectionState,
  systemHealth,
  messageCount,
  isConsoleOpen,
  onToggleConsole,
  memoryCount = 0,
  isMemoryOpen = false,
  onToggleMemory,
  onReconnect,
  onResetSession,
  isVoiceEnabled = true,
  voices = [],
  selectedVoice = '',
  onToggleVoiceEnabled,
  onSelectVoice,
}: StatusHeaderProps) {
  const [now, setNow] = useState<Date>(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const conn = getConnectionMeta(connectionState)
  const version = systemHealth?.version ? `v${systemHealth.version}` : 'v0.1.0'

  return (
    <header className="relative z-20 flex flex-wrap items-center justify-between gap-3 px-2 py-1">
      {/* Izquierda: Enlace LED + Versión */}
      <div className="flex items-center gap-3 font-mono-tech text-xs">
        <div className="flex items-center gap-2">
          <motion.span
            className={`w-2 h-2 rounded-full ${conn.dotClass}`}
            animate={{ opacity: [0.55, 1, 0.55] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          />
          <span className={`tracking-[0.2em] text-[11px] font-medium ${conn.textClass}`}>
            {conn.label}
          </span>
        </div>

        <span className="text-slate-700">|</span>

        <span className="text-[11px] tracking-[0.18em] text-cyan-300/75">
          CORE {version}
        </span>

        {!conn.isOnline && (
          <button
            type="button"
            onClick={onReconnect}
            title="Reconectar WebSocket"
            className="p-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Derecha: Reloj luminoso, selector de voz, mute y botones minimalistas */}
      <div className="flex items-center gap-2.5 sm:gap-3.5 font-mono-tech">
        <div className="flex items-baseline gap-2.5">
          <span className="text-sm sm:text-base font-semibold tracking-[0.18em] text-cyan-100 holo-glow-text">
            {formatClock(now)}
          </span>
          <span className="hidden md:inline text-[11px] tracking-wider text-slate-400 uppercase">
            {formatDateEs(now)}
          </span>
        </div>

        {/* Control de voz neuronal */}
        {onToggleVoiceEnabled && (
          <div className="flex items-center gap-1.5">
            {voices.length > 0 && onSelectVoice && (
              <select
                value={selectedVoice}
                onChange={(e) => onSelectVoice(e.target.value)}
                aria-label="Seleccionar voz de GÉNESIS"
                className="hidden sm:block max-w-[175px] truncate rounded-full border border-cyan-500/30 bg-slate-950/75 px-2.5 py-1 text-[11px] text-cyan-200 focus:outline-none focus:border-cyan-300/60 cursor-pointer"
              >
                {voices.map((v) => (
                  <option
                    key={v.id}
                    value={v.id}
                    className="bg-slate-950 text-slate-200"
                  >
                    {v.label}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={onToggleVoiceEnabled}
              title={isVoiceEnabled ? 'Silenciar voz de GÉNESIS' : 'Activar voz de GÉNESIS'}
              className={`p-2 rounded-full border transition-colors cursor-pointer ${
                isVoiceEnabled
                  ? 'border-cyan-400/45 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
                  : 'border-slate-700/60 bg-slate-950/60 text-slate-500 hover:text-slate-300'
              }`}
            >
              {isVoiceEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          {onToggleMemory && (
            <button
              type="button"
              onClick={onToggleMemory}
              title="Memoria Personal"
              className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] tracking-wider transition-colors cursor-pointer ${
                isMemoryOpen
                  ? 'border-cyan-300/70 bg-cyan-400/20 text-cyan-100'
                  : 'border-cyan-500/30 bg-slate-950/50 text-cyan-300 hover:bg-cyan-500/15'
              }`}
            >
              <Brain className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">MEMORIA</span>
              {memoryCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-cyan-400/20 text-cyan-200 text-[10px]">
                  {memoryCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleConsole}
            title="Consola / Historial"
            className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] tracking-wider transition-colors cursor-pointer ${
              isConsoleOpen
                ? 'border-cyan-300/70 bg-cyan-400/20 text-cyan-100'
                : 'border-cyan-500/30 bg-slate-950/50 text-cyan-300 hover:bg-cyan-500/15'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">CONSOLA</span>
            {messageCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-cyan-400/20 text-cyan-200 text-[10px]">
                {messageCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onResetSession}
            title="Nueva Sesión"
            className="p-2 rounded-full border border-cyan-500/25 bg-slate-950/50 text-cyan-300/80 hover:text-cyan-100 hover:border-cyan-400/50 hover:bg-cyan-500/15 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  )
}
