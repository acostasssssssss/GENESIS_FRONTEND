import { AlertTriangle, Radio, Terminal } from 'lucide-react'
import { useGenesisAgent } from '../../application/hooks/useGenesisAgent'
import { HoloCore } from '../components/hud/HoloCore'
import { StatusHeader } from '../components/hud/StatusHeader'

export function GenesisHudPage() {
  const {
    connectionState,
    agentStatus,
    activeSkill,
    sessionId,
    messages,
    telemetry,
    systemHealth,
    lastError,
    resetSession,
    reconnect,
  } = useGenesisAgent()

  return (
    <div className="hud-grid min-h-screen lg:h-screen lg:overflow-hidden flex flex-col p-3 sm:p-4 gap-3">
      {/* Header táctico */}
      <StatusHeader
        connectionState={connectionState}
        agentStatus={agentStatus}
        activeSkill={activeSkill}
        sessionId={sessionId}
        systemHealth={systemHealth}
        onReconnect={reconnect}
        onResetSession={resetSession}
      />

      {/* Banner discreto de alerta */}
      {lastError && (
        <div className="flex items-center gap-2.5 px-3.5 py-2 rounded border border-rose-500/40 bg-rose-950/50 text-rose-200 font-mono-tech text-xs">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span className="truncate">{lastError}</span>
        </div>
      )}

      {/* Grilla principal de 3 zonas */}
      <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Columna izquierda: Telemetría */}
        <section className="lg:col-span-3 hud-panel hud-corners p-4 flex flex-col justify-between min-h-[200px] lg:min-h-0">
          <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2.5">
            <div className="flex items-center gap-2 text-cyan-300 font-mono-tech text-xs tracking-widest uppercase">
              <Radio className="w-3.5 h-3.5" />
              <span>TELEMETRÍA // EVENTOS</span>
            </div>
            <span className="font-mono-tech text-[11px] px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/25 text-cyan-300">
              {telemetry.length}
            </span>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center text-center py-6 px-2">
            <p className="font-mono-tech text-xs text-slate-400 tracking-wider">
              EVENTOS REGISTRADOS: <span className="text-cyan-300">{telemetry.length}</span>
            </p>
            <p className="font-mono-tech text-[11px] text-slate-500 mt-2">
              Módulo TelemetryPanel pendiente (Lote 4.4)
            </p>
          </div>
        </section>

        {/* Zona central: Escenario del Núcleo */}
        <section className="lg:col-span-6 hud-panel hud-corners p-4 relative flex flex-col items-center justify-center min-h-[280px] lg:min-h-0 overflow-hidden">
          {/* Líneas de mira sutiles */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-20">
            <div className="w-full h-px bg-gradient-to-r from-transparent via-cyan-400 to-transparent" />
          </div>
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-20">
            <div className="h-full w-px bg-gradient-to-b from-transparent via-cyan-400 to-transparent" />
          </div>

          <HoloCore
            status={agentStatus}
            connectionState={connectionState}
            activeSkill={activeSkill}
          />
        </section>

        {/* Columna derecha: Consola de Comandos */}
        <section className="lg:col-span-3 hud-panel hud-corners p-4 flex flex-col justify-between min-h-[200px] lg:min-h-0">
          <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2.5">
            <div className="flex items-center gap-2 text-cyan-300 font-mono-tech text-xs tracking-widest uppercase">
              <Terminal className="w-3.5 h-3.5" />
              <span>CONSOLA DE COMANDOS</span>
            </div>
            <span className="font-mono-tech text-[11px] px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/25 text-cyan-300">
              {messages.length}
            </span>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center text-center py-6 px-2">
            <p className="font-mono-tech text-xs text-slate-400 tracking-wider">
              MENSAJES EN SESIÓN: <span className="text-cyan-300">{messages.length}</span>
            </p>
            <p className="font-mono-tech text-[11px] text-slate-500 mt-2">
              Módulo CommandConsole pendiente (Lote 4.4)
            </p>
          </div>
        </section>
      </main>

      {/* Footer técnico mínimo */}
      <footer className="hud-panel px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[11px] text-slate-400">
        <div className="flex items-center gap-4">
          <span>
            BACKEND:{' '}
            <strong className="text-cyan-300 uppercase">
              {systemHealth?.status ?? 'CHECKING'}
            </strong>
          </span>
          <span>
            ENV:{' '}
            <strong className="text-slate-300 uppercase">
              {systemHealth?.environment ?? 'LOCAL'}
            </strong>
          </span>
        </div>
        <div>
          WS LINK:{' '}
          <strong className="text-cyan-300 uppercase">{connectionState}</strong>
        </div>
      </footer>
    </div>
  )
}
