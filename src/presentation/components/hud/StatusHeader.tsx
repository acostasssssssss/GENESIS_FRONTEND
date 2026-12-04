import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Activity,
  Cpu,
  RefreshCw,
  RotateCcw,
  Wifi,
  WifiOff,
} from 'lucide-react'
import type {
  AgentStatus,
  ConnectionState,
  SystemHealth,
} from '../../../domain/entities/agent'

export interface StatusHeaderProps {
  connectionState: ConnectionState
  agentStatus: AgentStatus
  activeSkill: string | null
  sessionId: string | null
  systemHealth: SystemHealth | null
  onReconnect: () => void
  onResetSession: () => void
}

function formatClock(date: Date): string {
  return date.toLocaleTimeString('es-CO', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function getAgentStatusConfig(
  status: AgentStatus,
  activeSkill: string | null,
): { label: string; badgeClass: string; dotClass: string; pulse: boolean } {
  switch (status) {
    case 'listening':
      return {
        label: 'ESCUCHANDO',
        badgeClass: 'border-teal-400/45 bg-teal-500/15 text-teal-300',
        dotClass: 'bg-teal-400',
        pulse: true,
      }
    case 'thinking':
      return {
        label: 'PROCESANDO',
        badgeClass: 'border-indigo-400/40 bg-indigo-500/15 text-indigo-300',
        dotClass: 'bg-indigo-400',
        pulse: true,
      }
    case 'running_skill':
      return {
        label: activeSkill ? `EJECUTANDO: ${activeSkill}` : 'EJECUTANDO SKILL',
        badgeClass: 'border-amber-400/45 bg-amber-500/15 text-amber-300',
        dotClass: 'bg-amber-400',
        pulse: true,
      }
    case 'speaking':
      return {
        label: 'RESPONDIENDO',
        badgeClass: 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300',
        dotClass: 'bg-emerald-400',
        pulse: true,
      }
    case 'error':
      return {
        label: 'ALERTA',
        badgeClass: 'border-rose-500/50 bg-rose-500/15 text-rose-300',
        dotClass: 'bg-rose-400',
        pulse: true,
      }
    case 'idle':
    default:
      return {
        label: 'EN ESPERA',
        badgeClass: 'border-cyan-400/35 bg-cyan-500/10 text-cyan-300',
        dotClass: 'bg-cyan-400',
        pulse: false,
      }
  }
}

function getConnectionConfig(state: ConnectionState): {
  label: string
  className: string
  isOnline: boolean
} {
  switch (state) {
    case 'connected':
      return { label: 'ONLINE', className: 'text-emerald-400', isOnline: true }
    case 'connecting':
      return { label: 'CONECTANDO', className: 'text-cyan-300', isOnline: false }
    case 'reconnecting':
      return { label: 'RECONECTANDO', className: 'text-amber-300', isOnline: false }
    case 'disconnected':
    default:
      return { label: 'DESCONECTADO', className: 'text-rose-400', isOnline: false }
  }
}

export function StatusHeader({
  connectionState,
  agentStatus,
  activeSkill,
  sessionId,
  systemHealth,
  onReconnect,
  onResetSession,
}: StatusHeaderProps) {
  const [clock, setClock] = useState<string>(() => formatClock(new Date()))

  useEffect(() => {
    const timer = setInterval(() => {
      setClock(formatClock(new Date()))
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  const statusCfg = getAgentStatusConfig(agentStatus, activeSkill)
  const connCfg = getConnectionConfig(connectionState)
  const versionLabel = systemHealth?.version ? `v${systemHealth.version}` : 'v0.1.0'
  const shortSession = sessionId ? sessionId.slice(0, 8) : 'SIN SESIÓN'

  return (
    <header className="hud-panel hud-corners px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      {/* Izquierda: Identidad GÉNESIS */}
      <div className="flex items-center gap-3">
        <div className="relative flex items-center justify-center w-9 h-9 rounded-md border border-cyan-400/35 bg-cyan-500/10">
          <Cpu className="w-5 h-5 text-cyan-300" />
          <motion.span
            className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.9)]"
            animate={{ opacity: [0.4, 1, 0.4], scale: [0.9, 1.15, 0.9] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>
        <div>
          <h1 className="font-display text-base sm:text-lg font-bold tracking-[0.22em] text-cyan-300 leading-none">
            GÉNESIS
          </h1>
          <p className="font-mono-tech text-[10px] tracking-[0.2em] text-slate-400 mt-1 uppercase">
            NEURAL CORE {versionLabel}
          </p>
        </div>
      </div>

      {/* Centro: Pill de estado en vivo */}
      <div
        className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full border font-mono-tech text-xs tracking-wider ${statusCfg.badgeClass}`}
      >
        <motion.span
          className={`w-2 h-2 rounded-full ${statusCfg.dotClass}`}
          animate={statusCfg.pulse ? { opacity: [0.3, 1, 0.3], scale: [0.85, 1.25, 0.85] } : { opacity: 1 }}
          transition={statusCfg.pulse ? { duration: 1.1, repeat: Infinity, ease: 'easeInOut' } : undefined}
        />
        <Activity className="w-3.5 h-3.5 opacity-80" />
        <span className="truncate max-w-[220px] sm:max-w-xs">{statusCfg.label}</span>
      </div>

      {/* Derecha: Reloj, enlace WS, sesión y acciones */}
      <div className="flex items-center gap-3 sm:gap-4 font-mono-tech text-xs">
        <div className="hidden sm:flex items-center gap-1.5 text-slate-300 border-r border-cyan-500/20 pr-3">
          <span className="text-[10px] text-slate-500">UTC-5</span>
          <span className="tracking-widest">{clock}</span>
        </div>

        <div className="flex items-center gap-1.5">
          {connCfg.isOnline ? (
            <Wifi className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <WifiOff className="w-3.5 h-3.5 text-rose-400" />
          )}
          <span className={`text-[11px] tracking-wider ${connCfg.className}`}>
            {connCfg.label}
          </span>
          {!connCfg.isOnline && (
            <button
              type="button"
              onClick={onReconnect}
              title="Reconectar WebSocket"
              className="ml-1 p-1 rounded border border-cyan-500/30 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="hidden md:flex items-center gap-1.5 text-[11px] text-slate-400 border-l border-cyan-500/20 pl-3">
          <span className="text-slate-500">SID:</span>
          <span className="text-cyan-300/90">{shortSession}</span>
        </div>

        <button
          type="button"
          onClick={onResetSession}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-cyan-500/30 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20 hover:border-cyan-400/50 transition-colors text-[11px] tracking-wider uppercase cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Nueva Sesión</span>
        </button>
      </div>
    </header>
  )
}
