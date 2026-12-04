import { AlertTriangle } from 'lucide-react'
import { useGenesisAgent } from '../../application/hooks/useGenesisAgent'
import { CommandConsole } from '../components/hud/CommandConsole'
import { HoloCore } from '../components/hud/HoloCore'
import { StatusHeader } from '../components/hud/StatusHeader'
import { TelemetryPanel } from '../components/hud/TelemetryPanel'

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
    sendMessage,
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
        <div className="flex items-center gap-2.5 px-3.5 py-2 rounded border border-rose-500/40 bg-rose-950/50 text-rose-200 font-mono-tech text-xs shrink-0">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span className="truncate">{lastError}</span>
        </div>
      )}

      {/* Grilla principal de 3 zonas */}
      <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 lg:overflow-hidden">
        {/* Columna izquierda: Telemetría */}
        <div className="lg:col-span-3 min-h-0 h-full overflow-hidden">
          <TelemetryPanel
            entries={telemetry}
            activeSkill={activeSkill}
            agentStatus={agentStatus}
            connectionState={connectionState}
          />
        </div>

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
        <div className="lg:col-span-3 min-h-0 h-full overflow-hidden">
          <CommandConsole
            messages={messages}
            agentStatus={agentStatus}
            connectionState={connectionState}
            onSendMessage={sendMessage}
          />
        </div>
      </main>

      {/* Footer técnico mínimo */}
      <footer className="hud-panel px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[11px] text-slate-400 shrink-0">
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
