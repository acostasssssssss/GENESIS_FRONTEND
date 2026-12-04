import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  Mic,
  MicOff,
  Sparkles,
  Square,
  Terminal,
} from 'lucide-react'
import { useGenesisAgent } from '../../application/hooks/useGenesisAgent'
import { useGenesisVoice } from '../../application/hooks/useGenesisVoice'
import type { AgentStatus } from '../../domain/entities/agent'
import {
  CommandConsole,
  renderFormattedText,
} from '../components/hud/CommandConsole'
import { HoloCore } from '../components/hud/HoloCore'
import { NeuralPanel } from '../components/hud/NeuralPanel'
import { StatusHeader } from '../components/hud/StatusHeader'
import { TelemetryPanel } from '../components/hud/TelemetryPanel'

export function GenesisHudPage() {
  const [isConsoleOpen, setIsConsoleOpen] = useState(false)
  const lastSpokenIdRef = useRef<string | null>(null)

  const {
    connectionState,
    agentStatus,
    activeSkill,
    sessionId,
    messages,
    latestLiveReply,
    telemetry,
    systemHealth,
    lastError,
    sendMessage,
    resetSession,
    reconnect,
  } = useGenesisAgent()

  const {
    isSupported: isVoiceSupported,
    isListening,
    isSpeaking,
    isVoiceEnabled,
    interimTranscript,
    voices,
    selectedVoice,
    voiceError,
    toggleListening,
    speak,
    stopSpeaking,
    toggleVoiceEnabled,
    setSelectedVoice,
  } = useGenesisVoice({
    onTranscriptReady: sendMessage,
  })

  // Hablar automáticamente solo ante respuestas nuevas en vivo (evitando duplicados en StrictMode)
  useEffect(() => {
    if (!latestLiveReply) return
    if (lastSpokenIdRef.current === latestLiveReply.id) return
    lastSpokenIdRef.current = latestLiveReply.id
    void speak(latestLiveReply.content)
  }, [latestLiveReply, speak])

  const effectiveAgentStatus: AgentStatus = isListening
    ? 'listening'
    : isSpeaking
      ? 'speaking'
      : agentStatus

  const lastAssistantMessage = [...messages]
    .reverse()
    .find((m) => m.role === 'assistant')

  const isProcessing =
    effectiveAgentStatus === 'thinking' ||
    effectiveAgentStatus === 'running_skill'

  const bannerError = lastError ?? voiceError
  const isMicDisabled = !isVoiceSupported || connectionState !== 'connected'

  return (
    <div className="holo-chamber min-h-screen lg:h-screen lg:overflow-hidden flex flex-col p-3 sm:p-5 gap-3">
      {/* Barra superior minimalista */}
      <StatusHeader
        connectionState={connectionState}
        agentStatus={effectiveAgentStatus}
        activeSkill={activeSkill}
        sessionId={sessionId}
        systemHealth={systemHealth}
        messageCount={messages.length}
        isConsoleOpen={isConsoleOpen}
        onToggleConsole={() => setIsConsoleOpen((prev) => !prev)}
        onReconnect={reconnect}
        onResetSession={() => {
          stopSpeaking()
          resetSession()
        }}
        isVoiceEnabled={isVoiceEnabled}
        voices={voices}
        selectedVoice={selectedVoice}
        onToggleVoiceEnabled={toggleVoiceEnabled}
        onSelectVoice={setSelectedVoice}
      />

      {/* Banner discreto de alerta */}
      {bannerError && (
        <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg border border-rose-500/40 bg-rose-950/50 text-rose-200 font-mono-tech text-xs shrink-0">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span className="truncate">{bannerError}</span>
        </div>
      )}

      {/* Sala de control 3D: Telemetría | HoloCore | Actividad Neuronal */}
      <main className="holo-perspective flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center lg:overflow-hidden">
        <div className="lg:col-span-3 min-h-0 lg:h-[82%] max-h-[540px]">
          <TelemetryPanel
            entries={telemetry}
            activeSkill={activeSkill}
            agentStatus={effectiveAgentStatus}
            connectionState={connectionState}
            systemHealth={systemHealth}
          />
        </div>

        <section className="lg:col-span-6 relative flex flex-col items-center justify-center min-h-[340px] lg:h-full lg:min-h-0 overflow-hidden">
          <HoloCore
            status={effectiveAgentStatus}
            connectionState={connectionState}
            activeSkill={activeSkill}
          />
        </section>

        <div className="lg:col-span-3 min-h-0 lg:h-[82%] max-h-[540px]">
          <NeuralPanel
            agentStatus={effectiveAgentStatus}
            activeSkill={activeSkill}
            entries={telemetry}
            lastModel={lastAssistantMessage?.model}
          />
        </div>
      </main>

      {/* Zona inferior flotante orientada a voz */}
      <div className="relative z-20 flex flex-col items-center gap-2.5 shrink-0 pb-1">
        {/* Subtítulo holográfico vivo */}
        <AnimatePresence mode="wait">
          {isListening ? (
            <motion.div
              key="listening"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="max-w-2xl px-4 py-2 rounded-full holo-glass-3d border-teal-400/50 font-mono-tech text-xs sm:text-sm text-teal-200 tracking-wide"
            >
              {interimTranscript || 'Escuchando...'}
            </motion.div>
          ) : isProcessing ? (
            <motion.div
              key="processing"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="max-w-2xl px-4 py-1.5 rounded-full holo-glass-3d font-mono-tech text-xs text-cyan-200 tracking-wider"
            >
              {effectiveAgentStatus === 'running_skill' && activeSkill
                ? `Ejecutando herramienta: ${activeSkill}...`
                : 'GÉNESIS está procesando tu solicitud...'}
            </motion.div>
          ) : (
            lastAssistantMessage && (
              <motion.div
                key={lastAssistantMessage.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="max-w-2xl w-full px-4 py-2 rounded-xl holo-glass-3d text-center"
              >
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed line-clamp-2">
                  {renderFormattedText(lastAssistantMessage.content)}
                </p>
                {lastAssistantMessage.toolsUsed &&
                  lastAssistantMessage.toolsUsed.length > 0 && (
                    <div className="mt-1.5 flex items-center justify-center gap-1.5 flex-wrap">
                      {lastAssistantMessage.toolsUsed.map((tool) => (
                        <span
                          key={tool}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-amber-400/40 bg-amber-500/10 text-amber-300 font-mono-tech text-[10px]"
                        >
                          <Sparkles className="w-2.5 h-2.5" />
                          {tool}
                        </span>
                      ))}
                    </div>
                  )}
              </motion.div>
            )
          )}
        </AnimatePresence>

        {/* Dock inferior de control rápido */}
        <div className="flex items-center gap-3">
          <motion.button
            type="button"
            disabled={isMicDisabled}
            onClick={toggleListening}
            title={
              !isVoiceSupported
                ? 'Tu navegador no soporta reconocimiento de voz'
                : isListening
                  ? 'Detener escucha'
                  : 'Hablar con GÉNESIS'
            }
            animate={
              isListening
                ? {
                    scale: [1, 1.08, 1],
                    boxShadow: [
                      '0 0 18px rgba(45, 212, 191, 0.45)',
                      '0 0 34px rgba(34, 211, 238, 0.85)',
                      '0 0 18px rgba(45, 212, 191, 0.45)',
                    ],
                  }
                : undefined
            }
            transition={
              isListening
                ? { duration: 1.2, repeat: Infinity, ease: 'easeInOut' }
                : undefined
            }
            className={`w-12 h-12 rounded-full border flex items-center justify-center transition-colors ${
              isListening
                ? 'border-teal-300 bg-teal-500/25 text-teal-100 cursor-pointer'
                : 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25 hover:border-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.22)] cursor-pointer'
            } disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            {isListening ? (
              <MicOff className="w-5 h-5" />
            ) : (
              <Mic className="w-5 h-5" />
            )}
          </motion.button>

          {isSpeaking && (
            <button
              type="button"
              onClick={stopSpeaking}
              title="Detener audio de GÉNESIS"
              className="flex items-center gap-1.5 px-3 py-2 rounded-full border border-emerald-400/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 font-mono-tech text-xs tracking-wider transition-colors cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Detener voz</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsConsoleOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-full holo-glass-3d text-cyan-200 hover:text-cyan-100 hover:border-cyan-300/60 font-mono-tech text-xs tracking-wider transition-colors cursor-pointer"
          >
            <Terminal className="w-4 h-4 text-cyan-300" />
            <span>Escribir comando / Historial</span>
          </button>
        </div>
      </div>

      {/* Drawer flotante de Consola */}
      <AnimatePresence>
        {isConsoleOpen && (
          <CommandConsole
            messages={messages}
            agentStatus={effectiveAgentStatus}
            connectionState={connectionState}
            onSendMessage={sendMessage}
            onClose={() => setIsConsoleOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
