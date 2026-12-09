import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  MessageSquare,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react'
import type {
  AgentStatus,
  ConnectionState,
  SystemHealth,
} from '../../../domain/entities/agent'
import type { VoiceOption } from '../../../domain/entities/voice'
import type { GroqRateLimitState } from '../../../application/hooks/useGroqRateLimit'

export interface StatusHeaderProps {
  connectionState: ConnectionState
  agentStatus: AgentStatus
  activeSkill: string | null
  sessionId: string | null
  systemHealth: SystemHealth | null
  rateLimit?: GroqRateLimitState
  onOpenSystemStation?: () => void
  messageCount: number
  isConsoleOpen: boolean
  onToggleConsole: () => void
  onRefreshState?: () => void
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
  rateLimit,
  onOpenSystemStation,
  messageCount,
  isConsoleOpen,
  onToggleConsole,
  onRefreshState,
  onReconnect,
  onResetSession,
  isVoiceEnabled = true,
  voices = [],
  selectedVoice = '',
  onToggleVoiceEnabled,
  onSelectVoice,
}: StatusHeaderProps) {
  const [now, setNow] = useState<Date>(() => new Date())
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const popoverRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!isSettingsOpen) return
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        setIsSettingsOpen(false)
      }
    }
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsSettingsOpen(false)
    }
    document.addEventListener('mousedown', handleOutsideClick)
    window.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      window.removeEventListener('keydown', handleEsc)
    }
  }, [isSettingsOpen])

  const conn = getConnectionMeta(connectionState)
  const version = systemHealth?.version ? `v${systemHealth.version}` : 'v0.1.0'

  return (
    <header className="relative z-40 grid grid-cols-3 items-center px-3 sm:px-5 py-1.5 font-mono-tech">
      {/* Zona Izquierda: Estado compacto + nombre/versión */}
      <div className="flex items-center gap-2.5 text-xs min-w-0">
        <div className="flex items-center gap-1.5 shrink-0">
          <motion.span
            className={`w-2 h-2 rounded-full ${conn.dotClass}`}
            animate={{ opacity: [0.55, 1, 0.55] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          />
          <span
            className={`tracking-[0.18em] text-[10px] sm:text-[11px] font-medium ${conn.textClass}`}
          >
            {conn.label}
          </span>
        </div>

        <span className="hidden sm:inline text-slate-700">|</span>

        <span className="hidden sm:inline text-[10px] tracking-[0.2em] text-cyan-200/75 truncate">
          GÉNESIS {version}
        </span>

        {/* Micro-indicador discreto de Cuota TPM de Groq */}
        {rateLimit && (
          <>
            <span className="hidden md:inline text-slate-700">|</span>
            {!rateLimit.hasData ? (
              <button
                type="button"
                onClick={onOpenSystemStation}
                title="Cuota TPM de Groq — en espera de actividad"
                className="hidden md:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-slate-700/60 bg-slate-950/50 text-[10px] tracking-wider text-slate-500 hover:text-slate-300 transition-colors cursor-pointer shrink-0"
              >
                <span>TPM --</span>
              </button>
            ) : (
              (() => {
                const pct = rateLimit.percent ?? 100
                const remStr =
                  rateLimit.remainingTokens != null
                    ? rateLimit.remainingTokens.toLocaleString('en-US')
                    : '--'
                const limStr =
                  rateLimit.limitTokens != null
                    ? rateLimit.limitTokens.toLocaleString('en-US')
                    : '--'
                const resetNote = rateLimit.isRecharged
                  ? 'cupo listo'
                  : `recarga en ${rateLimit.secondsLeft}s`
                const tooltip = `${rateLimit.model || 'groq'} · ${remStr} / ${limStr} TPM · ${resetNote}`

                const pillStyle =
                  rateLimit.status === 'critical'
                    ? 'border-rose-400/50 bg-rose-950/45 text-rose-200 animate-pulse'
                    : rateLimit.status === 'warn'
                      ? 'border-amber-400/45 bg-amber-950/35 text-amber-200'
                      : 'border-cyan-400/35 bg-cyan-950/35 text-cyan-200'

                const barColor =
                  rateLimit.status === 'critical'
                    ? 'bg-rose-400'
                    : rateLimit.status === 'warn'
                      ? 'bg-amber-400'
                      : 'bg-cyan-300'

                const labelText =
                  rateLimit.status === 'ok'
                    ? `TPM ${pct}%`
                    : `TPM ${pct}% · ${rateLimit.secondsLeft}s`

                return (
                  <button
                    type="button"
                    onClick={onOpenSystemStation}
                    title={tooltip}
                    className={`hidden md:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] tracking-wider transition-colors hover:brightness-115 cursor-pointer shrink-0 ${pillStyle}`}
                  >
                    <span className="w-10 h-1 rounded-full bg-slate-900/90 overflow-hidden shrink-0">
                      <span
                        className={`block h-full rounded-full transition-all duration-500 ${barColor}`}
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </span>
                    <span className="whitespace-nowrap">{labelText}</span>
                  </button>
                )
              })()
            )}
          </>
        )}

        {!conn.isOnline && (
          <button
            type="button"
            onClick={onReconnect}
            title="Reconectar WebSocket"
            className="p-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Zona Centro: Reloj digital limpio + fecha sutil */}
      <div className="flex flex-col sm:flex-row items-center justify-center sm:gap-2.5 leading-tight">
        <span className="text-sm sm:text-base font-semibold tracking-[0.2em] text-cyan-100 holo-glow-text">
          {formatClock(now)}
        </span>
        <span className="text-[9px] sm:text-[10px] tracking-[0.16em] text-slate-400/85 uppercase">
          {formatDateEs(now)}
        </span>
      </div>

      {/* Zona Derecha: Solo accesos esenciales (audio + popover de ajustes) */}
      <div className="flex items-center justify-end gap-2" ref={popoverRef}>
        {onToggleVoiceEnabled && (
          <button
            type="button"
            onClick={onToggleVoiceEnabled}
            title={
              isVoiceEnabled
                ? 'Silenciar voz de GÉNESIS'
                : 'Activar voz de GÉNESIS'
            }
            className={`p-2 rounded-full border transition-colors cursor-pointer ${
              isVoiceEnabled
                ? 'border-cyan-400/40 bg-cyan-500/12 text-cyan-200 hover:bg-cyan-500/22'
                : 'border-slate-700/60 bg-slate-950/60 text-slate-500 hover:text-slate-300'
            }`}
          >
            {isVoiceEnabled ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
          </button>
        )}

        <div className="relative">
          <button
            type="button"
            onClick={() => setIsSettingsOpen((prev) => !prev)}
            title="Ajustes y controles"
            aria-expanded={isSettingsOpen}
            className={`p-2 rounded-full border transition-colors cursor-pointer ${
              isSettingsOpen
                ? 'border-cyan-300/70 bg-cyan-400/20 text-cyan-100'
                : 'border-cyan-500/30 bg-slate-950/60 text-cyan-300/90 hover:bg-cyan-500/15'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>

          <AnimatePresence>
            {isSettingsOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.97 }}
                transition={{ duration: 0.16 }}
                className="absolute right-0 mt-2 w-64 rounded-xl border border-cyan-400/35 bg-slate-950/95 backdrop-blur-md p-3 shadow-[0_14px_38px_rgba(0,6,22,0.85)] flex flex-col gap-2.5 z-50"
              >
                <p className="text-[10px] tracking-[0.22em] text-cyan-300/80 uppercase border-b border-cyan-500/20 pb-1.5">
                  PANEL DE AJUSTES
                </p>

                {voices.length > 0 && onSelectVoice && (
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="genesis-voice-select"
                      className="text-[10px] tracking-wider text-slate-400 uppercase"
                    >
                      Voz neuronal
                    </label>
                    <select
                      id="genesis-voice-select"
                      value={selectedVoice}
                      onChange={(e) => onSelectVoice(e.target.value)}
                      className="w-full truncate rounded-lg border border-cyan-500/30 bg-slate-900/90 px-2.5 py-1.5 text-[11px] text-cyan-100 focus:outline-none focus:border-cyan-300/60 cursor-pointer"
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
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIsSettingsOpen(false)
                    onToggleConsole()
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg border text-[11px] tracking-wider transition-colors cursor-pointer ${
                    isConsoleOpen
                      ? 'border-cyan-300/60 bg-cyan-500/20 text-cyan-100'
                      : 'border-cyan-500/25 bg-slate-900/70 text-slate-200 hover:bg-cyan-500/15'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <MessageSquare className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Consola / Logs</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-200 text-[10px]">
                    {messageCount}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      onRefreshState?.()
                      if (!conn.isOnline) onReconnect()
                      setIsSettingsOpen(false)
                    }}
                    className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg border border-cyan-500/25 bg-slate-900/70 text-[10px] text-cyan-200 hover:bg-cyan-500/15 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Recargar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onResetSession()
                      setIsSettingsOpen(false)
                    }}
                    className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg border border-slate-700/70 bg-slate-900/70 text-[10px] text-slate-300 hover:text-cyan-100 hover:border-cyan-400/45 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reiniciar</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  )
}
