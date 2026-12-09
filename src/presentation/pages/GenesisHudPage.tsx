import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  AudioLines,
  ChevronLeft,
  ChevronRight,
  Compass,
  Ear,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Square,
  Terminal,
  X,
} from 'lucide-react'
import { useGenesisAgent } from '../../application/hooks/useGenesisAgent'
import { useGenesisMemory } from '../../application/hooks/useGenesisMemory'
import { useGenesisStandby } from '../../application/hooks/useGenesisStandby'
import { useGenesisVoice } from '../../application/hooks/useGenesisVoice'
import {
  useOrbitalCarousel,
  type OrbitalStationId,
} from '../../application/hooks/useOrbitalCarousel'
import {
  bringAppWindowToFront,
  playWakeChime,
} from '../../infrastructure/desktop/wakeFeedback'
import type { AgentStatus } from '../../domain/entities/agent'
import { CommandConsole } from '../components/hud/CommandConsole'
import { HoloCore } from '../components/hud/HoloCore'
import { MemoryStationPanel } from '../components/hud/MemoryStationPanel'
import { NeuralPanel } from '../components/hud/NeuralPanel'
import { OrbitalStage } from '../components/hud/OrbitalStage'
import { StatusHeader } from '../components/hud/StatusHeader'
import { TelemetryPanel } from '../components/hud/TelemetryPanel'
import {
  HOLO_STATE_THEMES,
  pickAutonomousHoloTheme,
  toMonochromeHoloTheme,
  type HoloTheme,
} from '../theme/holoTheme'

const THEME_CHANGE_COOLDOWN_MS = 2800
const IDLE_DRIFT_MIN_MS = 15000
const IDLE_DRIFT_MAX_MS = 24000
const AUTO_LISTEN_DELAY_MS = 300
const CONVERSATION_SILENCE_STOP_MS = 1100
const MANUAL_SILENCE_STOP_MS = 2200
const AUTO_LISTEN_STORAGE_KEY = 'genesis_auto_listen_enabled'
const STANDBY_STORAGE_KEY = 'genesis_standby_enabled'

function readStoredAutoListen(): boolean {
  try {
    const raw = localStorage.getItem(AUTO_LISTEN_STORAGE_KEY)
    if (raw === null) return true
    return raw === 'true'
  } catch {
    return true
  }
}

function readStoredStandby(): boolean {
  try {
    return localStorage.getItem(STANDBY_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

export function shouldAutoListen(
  replyText: string,
  hasPendingConfirmation: boolean,
): boolean {
  if (hasPendingConfirmation) return true

  const trimmed = replyText.trim()
  if (!trimmed) return false

  if (/\?["'»)\]]*$/.test(trimmed)) {
    return true
  }

  const sentences = trimmed
    .split(/(?<=[.!])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
  const lastSentence = sentences[sentences.length - 1] ?? ''
  return lastSentence.includes('¿') || lastSentence.includes('?')
}

function renderCleanSubtitle(text: string): ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*)/g)
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      )
    }
    if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      return (
        <em key={idx} className="italic text-slate-100">
          {token.slice(1, -1)}
        </em>
      )
    }
    return <span key={idx}>{token}</span>
  })
}

export function GenesisHudPage() {
  const [isConsoleOpen, setIsConsoleOpen] = useState(false)
  const [quickCommand, setQuickCommand] = useState('')
  const [showReplySubtitle, setShowReplySubtitle] = useState(false)
  const [cliJobBadge, setCliJobBadge] = useState<string | null>(null)
  const [isAutoListenEnabled, setIsAutoListenEnabled] = useState<boolean>(() =>
    readStoredAutoListen(),
  )
  const [isStandbyEnabled, setIsStandbyEnabled] = useState<boolean>(() =>
    readStoredStandby(),
  )
  const [autonomousTheme, setAutonomousTheme] = useState<HoloTheme>(
    () => HOLO_STATE_THEMES.idle,
  )

  const {
    angleDeg,
    activeStation,
    isDragging,
    parallax,
    goToStation,
    stepBy,
    bindStageHandlers,
  } = useOrbitalCarousel('core')
  const lastSpokenIdRef = useRef<string | null>(null)
  const lastCliJobIdRef = useRef<string | null>(null)
  const lastMemorySyncTelemetryIdRef = useRef<string | null>(null)
  const wasSpeakingRef = useRef(false)
  const prevIsSpeakingForAutoListenRef = useRef(false)
  const manuallyStoppedTtsRef = useRef(false)
  const manuallyCanceledListeningRef = useRef(false)
  const lastAutoListenKeyRef = useRef<string | null>(null)
  const autoListenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastThemeChangeAtRef = useRef<number>(Date.now())
  const prevStatusRef = useRef<AgentStatus>('idle')

  const {
    connectionState,
    agentStatus,
    activeSkill,
    sessionId,
    messages,
    latestLiveReply,
    latestCliJobNotification,
    telemetry,
    systemHealth,
    lastError,
    pendingConfirmation,
    sendMessage,
    resetSession,
    reconnect,
  } = useGenesisAgent()

  const {
    isSupported: isVoiceSupported,
    isListening,
    isTranscribing,
    isSpeaking,
    audioLevelRef,
    isVoiceEnabled,
    interimTranscript,
    voices,
    selectedVoice,
    voiceError,
    startListening,
    toggleListening,
    stopListening,
    cancelListening,
    speak,
    stopSpeaking,
    toggleVoiceEnabled,
    setSelectedVoice,
  } = useGenesisVoice({
    onTranscriptReady: sendMessage,
    silenceStopMs: isAutoListenEnabled
      ? CONVERSATION_SILENCE_STOP_MS
      : MANUAL_SILENCE_STOP_MS,
  })

  const {
    facts: memoryFacts,
    total: memoryTotal,
    selectedCategory: memoryCategory,
    isLoading: isMemoryLoading,
    isSaving: isMemorySaving,
    deletingId: deletingMemoryId,
    memoryError,
    refreshFacts,
    saveFact,
    removeFact,
    setSelectedCategory: setMemoryCategory,
  } = useGenesisMemory()

  useEffect(() => {
    if (!latestLiveReply) return
    if (lastSpokenIdRef.current === latestLiveReply.id) return
    lastSpokenIdRef.current = latestLiveReply.id
    void speak(latestLiveReply.content, latestLiveReply.id)
  }, [latestLiveReply, speak])

  // Badge temporal de informe guardado (6.5s sin cancelarse por cambios de isSpeaking)
  useEffect(() => {
    if (!latestCliJobNotification) return
    setCliJobBadge('Informe guardado: GENESIS_ULTIMO_INFORME.md')
    const badgeTimer = setTimeout(() => {
      setCliJobBadge(null)
    }, 6500)
    return () => clearTimeout(badgeTimer)
  }, [latestCliJobNotification])

  // Notificación proactiva por voz de jobs CLI (sin interrumpir turnos activos)
  useEffect(() => {
    if (!latestCliJobNotification) return
    if (lastCliJobIdRef.current === latestCliJobNotification.id) return
    lastCliJobIdRef.current = latestCliJobNotification.id

    const isVoiceBusy = isListening || isSpeaking || isTranscribing
    if (isVoiceEnabled && !isVoiceBusy) {
      void speak(
        latestCliJobNotification.message,
        `cli:${latestCliJobNotification.id}`,
      )
    }
  }, [
    latestCliJobNotification,
    isVoiceEnabled,
    isListening,
    isSpeaking,
    isTranscribing,
    speak,
  ])

  // Mostrar subtítulo 6s cuando la voz está silenciada y llega una respuesta viva
  useEffect(() => {
    if (!latestLiveReply || isVoiceEnabled) return
    setShowReplySubtitle(true)
    const timer = setTimeout(() => {
      setShowReplySubtitle(false)
    }, 6000)
    return () => clearTimeout(timer)
  }, [latestLiveReply, isVoiceEnabled])

  // Sincronizar visibilidad del subtítulo con isSpeaking (1.5s de gracia al terminar de hablar)
  useEffect(() => {
    if (isSpeaking && latestLiveReply) {
      wasSpeakingRef.current = true
      setShowReplySubtitle(true)
      return
    }

    if (wasSpeakingRef.current && !isSpeaking) {
      wasSpeakingRef.current = false
      if (isListening) {
        setShowReplySubtitle(false)
        return
      }
      const timer = setTimeout(() => {
        setShowReplySubtitle(false)
      }, 1500)
      return () => clearTimeout(timer)
    }
  }, [isSpeaking, isListening, latestLiveReply])

  // Sincronización automática cuando GÉNESIS guarda o borra recuerdos conversando
  useEffect(() => {
    const latest = telemetry[0]
    if (!latest) return
    if (latest.id === lastMemorySyncTelemetryIdRef.current) return
    const isMemorySkillEvent =
      (latest.event === 'skill_end' || latest.event === 'reply') &&
      (latest.detail.includes('save_memory_fact') ||
        latest.detail.includes('delete_memory_fact'))
    if (isMemorySkillEvent) {
      lastMemorySyncTelemetryIdRef.current = latest.id
      void refreshFacts()
    }
  }, [telemetry, refreshFacts])

  useEffect(() => {
    if (activeStation === 'memory') {
      void refreshFacts()
    }
  }, [activeStation, refreshFacts])

  const handleToggleConsole = () => {
    setIsConsoleOpen((prev) => !prev)
  }

  const handleToggleMemory = () => {
    if (activeStation === 'memory') {
      goToStation('core')
    } else {
      goToStation('memory')
    }
  }

  const effectiveAgentStatus: AgentStatus = isListening
    ? 'listening'
    : isSpeaking
      ? 'speaking'
      : agentStatus

  // Cambio controlado por transición de estado con cooldown anti-discoteca (2800 ms)
  useEffect(() => {
    const previousStatus = prevStatusRef.current
    prevStatusRef.current = effectiveAgentStatus

    if (
      previousStatus === effectiveAgentStatus ||
      effectiveAgentStatus === 'error'
    ) {
      return
    }

    const now = Date.now()
    if (now - lastThemeChangeAtRef.current < THEME_CHANGE_COOLDOWN_MS) {
      return
    }

    lastThemeChangeAtRef.current = now
    setAutonomousTheme((prev) => pickAutonomousHoloTheme(prev.primary))
  }, [effectiveAgentStatus])

  // Deriva lenta y orgánica mientras GÉNESIS está en reposo (15s - 24s)
  useEffect(() => {
    if (effectiveAgentStatus !== 'idle') return

    let driftTimer: ReturnType<typeof setTimeout> | null = null
    let cancelled = false

    const scheduleDrift = () => {
      const delayMs =
        IDLE_DRIFT_MIN_MS +
        Math.floor(Math.random() * (IDLE_DRIFT_MAX_MS - IDLE_DRIFT_MIN_MS + 1))

      driftTimer = setTimeout(() => {
        if (cancelled) return
        lastThemeChangeAtRef.current = Date.now()
        setAutonomousTheme((prev) => pickAutonomousHoloTheme(prev.primary))
        scheduleDrift()
      }, delayMs)
    }

    scheduleDrift()

    return () => {
      cancelled = true
      if (driftTimer !== null) {
        clearTimeout(driftTimer)
      }
    }
  }, [effectiveAgentStatus])

  const activeTheme: HoloTheme =
    effectiveAgentStatus === 'error'
      ? HOLO_STATE_THEMES.error
      : effectiveAgentStatus === 'speaking'
        ? toMonochromeHoloTheme(autonomousTheme)
        : autonomousTheme
  const themeVars = {
    '--holo-primary': activeTheme.primary,
    '--holo-secondary': activeTheme.secondary,
    '--holo-glow': activeTheme.glow,
    '--holo-border': activeTheme.border,
  } as CSSProperties

  const lastAssistantMessage = [...messages]
    .reverse()
    .find((m) => m.role === 'assistant')

  const recentTools = Array.from(
    new Set(
      [...messages]
        .reverse()
        .flatMap((m) => m.toolsUsed ?? [])
        .filter(Boolean),
    ),
  ).slice(0, 4)

  const isProcessing =
    isTranscribing ||
    effectiveAgentStatus === 'thinking' ||
    effectiveAgentStatus === 'running_skill'

  const clearAutoListenTimer = () => {
    if (autoListenTimerRef.current !== null) {
      clearTimeout(autoListenTimerRef.current)
      autoListenTimerRef.current = null
    }
  }

  const handleManualStopSpeaking = () => {
    manuallyStoppedTtsRef.current = true
    clearAutoListenTimer()
    stopSpeaking()
  }

  const handleManualCancelListening = () => {
    manuallyCanceledListeningRef.current = true
    clearAutoListenTimer()
    cancelListening()
  }

  const handleToggleAutoListen = () => {
    setIsAutoListenEnabled((prev) => {
      const next = !prev
      if (!next) {
        clearAutoListenTimer()
      }
      try {
        localStorage.setItem(AUTO_LISTEN_STORAGE_KEY, String(next))
      } catch {
        // Ignore storage errors
      }
      return next
    })
  }

  const handleToggleStandby = () => {
    setIsStandbyEnabled((prev) => {
      const next = !prev
      try {
        localStorage.setItem(STANDBY_STORAGE_KEY, String(next))
      } catch {
        // Ignore storage errors
      }
      return next
    })
  }

  const isStandbyBusy =
    isListening ||
    isTranscribing ||
    isProcessing ||
    isSpeaking ||
    connectionState !== 'connected'

  const {
    isStandbyActive,
    wakeWordAvailable,
    standbyError,
  } = useGenesisStandby({
    enabled: isStandbyEnabled,
    isBusy: isStandbyBusy,
    onWakeWordDetected: () => {
      clearAutoListenTimer()
      playWakeChime('wake')
      void bringAppWindowToFront()
      startListening()
    },
    onDoubleClapDetected: () => {
      clearAutoListenTimer()
      playWakeChime('welcome')
      void bringAppWindowToFront()
      const localDateTime = new Date().toLocaleString('es-CO', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
      sendMessage(
        `[PROTOCOLO_BIENVENIDA] El usuario acaba de activar el protocolo de bienvenida del día con un doble aplauso. Hora local actual: ${localDateTime}.`,
      )
    },
  })

  // Modo Conversación Continua: al terminar TTS (true -> false), reabre micrófono tras 450ms
  useEffect(() => {
    const wasSpeaking = prevIsSpeakingForAutoListenRef.current
    prevIsSpeakingForAutoListenRef.current = isSpeaking

    if (isSpeaking) {
      manuallyStoppedTtsRef.current = false
      manuallyCanceledListeningRef.current = false
      clearAutoListenTimer()
      return
    }

    if (!wasSpeaking) {
      if (isListening || isTranscribing || isProcessing || !isAutoListenEnabled) {
        clearAutoListenTimer()
      }
      return
    }

    if (manuallyStoppedTtsRef.current || manuallyCanceledListeningRef.current) {
      manuallyStoppedTtsRef.current = false
      manuallyCanceledListeningRef.current = false
      return
    }

    if (
      !isAutoListenEnabled ||
      !isVoiceSupported ||
      connectionState !== 'connected' ||
      isListening ||
      isTranscribing ||
      isProcessing
    ) {
      return
    }

    const triggerKey = `${latestLiveReply?.id ?? 'none'}:${pendingConfirmation?.confirmationId ?? 'none'}`
    if (lastAutoListenKeyRef.current === triggerKey) {
      return
    }
    lastAutoListenKeyRef.current = triggerKey

    clearAutoListenTimer()
    autoListenTimerRef.current = setTimeout(() => {
      autoListenTimerRef.current = null
      startListening()
    }, AUTO_LISTEN_DELAY_MS)
  }, [
    isSpeaking,
    isAutoListenEnabled,
    isVoiceSupported,
    connectionState,
    isListening,
    isTranscribing,
    isProcessing,
    latestLiveReply,
    pendingConfirmation,
    startListening,
  ])

  useEffect(() => {
    return () => {
      clearAutoListenTimer()
    }
  }, [])

  const bannerError = lastError ?? voiceError ?? standbyError
  const isMicDisabled =
    !isVoiceSupported || isTranscribing || connectionState !== 'connected'

  const canSendQuickCommand =
    connectionState === 'connected' && !isProcessing && quickCommand.trim().length > 0

  const handleQuickCommandSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!canSendQuickCommand) return
    clearAutoListenTimer()
    sendMessage(quickCommand.trim())
    setQuickCommand('')
  }

  const compassOrder: { id: OrbitalStationId; label: string }[] = [
    { id: 'system', label: 'Sistema' },
    { id: 'core', label: 'Núcleo' },
    { id: 'genesis', label: 'Génesis' },
    { id: 'memory', label: 'Memoria' },
  ]

  return (
    <div
      style={themeVars}
      className="holo-chamber relative h-[100dvh] overflow-hidden flex flex-col px-2.5 sm:px-4 py-2 gap-1.5"
    >
      {/* Marco SVG liviano de arcos de cabina en las 4 esquinas */}
      <svg
        className="pointer-events-none fixed inset-0 w-full h-full z-10 opacity-45"
        preserveAspectRatio="none"
        viewBox="0 0 1000 600"
        aria-hidden="true"
      >
        <path
          d="M 14 78 Q 14 14 96 14"
          fill="none"
          stroke={activeTheme.secondary}
          strokeWidth="1.5"
        />
        <path
          d="M 904 14 Q 986 14 986 78"
          fill="none"
          stroke={activeTheme.secondary}
          strokeWidth="1.5"
        />
        <path
          d="M 14 522 Q 14 586 96 586"
          fill="none"
          stroke={activeTheme.primary}
          strokeWidth="1.5"
        />
        <path
          d="M 904 586 Q 986 586 986 522"
          fill="none"
          stroke={activeTheme.primary}
          strokeWidth="1.5"
        />
      </svg>

      {/* Arco superior fijo de cabina: estado del backend + brújula orbital 360° */}
      <div className="cockpit-arc-top relative z-30 shrink-0 flex flex-col gap-1.5 pb-1.5">
        <StatusHeader
          connectionState={connectionState}
          agentStatus={effectiveAgentStatus}
          activeSkill={activeSkill}
          sessionId={sessionId}
          systemHealth={systemHealth}
          messageCount={messages.length}
          isConsoleOpen={isConsoleOpen}
          onToggleConsole={handleToggleConsole}
          memoryCount={memoryTotal}
          isMemoryOpen={activeStation === 'memory'}
          onToggleMemory={handleToggleMemory}
          onReconnect={reconnect}
          onResetSession={() => {
            handleManualStopSpeaking()
            lastAutoListenKeyRef.current = null
            setShowReplySubtitle(false)
            resetSession()
          }}
          isVoiceEnabled={isVoiceEnabled}
          voices={voices}
          selectedVoice={selectedVoice}
          onToggleVoiceEnabled={toggleVoiceEnabled}
          onSelectVoice={setSelectedVoice}
        />

        {/* Brújula orbital discreta */}
        <div className="flex items-center justify-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => stepBy(-1)}
            title="Girar a la izquierda (←)"
            className="p-1 rounded-full border border-cyan-500/25 bg-slate-950/65 text-slate-300 hover:text-cyan-200 hover:border-cyan-400/55 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          <div className="flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-cyan-500/25 bg-slate-950/70 font-mono-tech text-[10px] sm:text-[11px] tracking-[0.16em]">
            <Compass
              className="w-3 h-3 mr-0.5 hidden sm:inline"
              style={{ color: activeTheme.secondary }}
            />
            {compassOrder.map((st, idx) => {
              const isActive = activeStation === st.id
              return (
                <div key={st.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => goToStation(st.id)}
                    className={`px-2 py-0.5 rounded-full uppercase transition-all cursor-pointer ${
                      isActive
                        ? 'font-semibold text-white bg-cyan-500/20 border border-cyan-400/55'
                        : 'text-slate-400 hover:text-slate-100 border border-transparent'
                    }`}
                    style={
                      isActive
                        ? {
                            borderColor: activeTheme.secondary,
                            color: activeTheme.secondary,
                          }
                        : undefined
                    }
                  >
                    {st.label}
                  </button>
                  {idx < compassOrder.length - 1 && (
                    <span className="text-slate-700">·</span>
                  )}
                </div>
              )
            })}
          </div>

          <button
            type="button"
            onClick={() => stepBy(1)}
            title="Girar a la derecha (→)"
            className="p-1 rounded-full border border-cyan-500/25 bg-slate-950/65 text-slate-300 hover:text-cyan-200 hover:border-cyan-400/55 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          <span className="hidden lg:inline font-mono-tech text-[9px] tracking-[0.14em] text-slate-500 uppercase ml-1">
            Arrastra · ←→ · Shift+Scroll
          </span>
        </div>
      </div>

      {/* Banner discreto de alerta */}
      {bannerError && (
        <div className="relative z-30 flex items-center gap-2.5 px-3.5 py-1 rounded-lg border border-rose-500/40 bg-rose-950/50 text-rose-200 font-mono-tech text-xs shrink-0">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span className="truncate">{bannerError}</span>
        </div>
      )}

      {/* Escenario Orbital 3D Infinito de 360° (4 estaciones cada 90°) */}
      <OrbitalStage
        angleDeg={angleDeg}
        activeStation={activeStation}
        isDragging={isDragging}
        parallax={parallax}
        onSelectStation={goToStation}
        bindStageHandlers={bindStageHandlers}
        coreLayer={
          <HoloCore
            status={effectiveAgentStatus}
            connectionState={connectionState}
            activeSkill={activeSkill}
            theme={activeTheme}
            orbitalAngleDeg={angleDeg}
            activeStation={activeStation}
            audioLevelRef={audioLevelRef}
          />
        }
        stations={{
          system: (
            <TelemetryPanel
              entries={telemetry}
              activeSkill={activeSkill}
              agentStatus={effectiveAgentStatus}
              connectionState={connectionState}
              systemHealth={systemHealth}
            />
          ),
          genesis: (
            <div className="w-full h-full flex flex-col overflow-hidden">
              <div className="flex-1 min-h-0">
                <NeuralPanel
                  agentStatus={effectiveAgentStatus}
                  activeSkill={activeSkill}
                  entries={telemetry}
                  lastModel={lastAssistantMessage?.model}
                  recentTools={recentTools}
                  isVisible={activeStation !== 'system'}
                />
              </div>
              <div className="px-4 pb-3 pt-1 border-t border-cyan-500/15 flex items-center justify-between gap-2 shrink-0">
                <span className="font-mono-tech text-[10px] text-slate-400 truncate">
                  {messages.length} mensajes en sesión
                </span>
                <button
                  type="button"
                  onClick={() => setIsConsoleOpen(true)}
                  className="px-2.5 py-1 rounded-full border border-cyan-400/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25 font-mono-tech text-[10px] tracking-wider uppercase cursor-pointer"
                >
                  Abrir historial
                </button>
              </div>
            </div>
          ),
          memory: (
            <MemoryStationPanel
              facts={memoryFacts}
              total={memoryTotal}
              selectedCategory={memoryCategory}
              isLoading={isMemoryLoading}
              isSaving={isMemorySaving}
              deletingId={deletingMemoryId}
              memoryError={memoryError}
              theme={activeTheme}
              onSelectCategory={setMemoryCategory}
              onRefresh={() => void refreshFacts()}
              onSaveFact={saveFact}
              onRemoveFact={removeFact}
            />
          ),
        }}
      />

      {/* Arco inferior fijo de cabina: subtítulo vivo + barra de comandos + micrófono */}
      <footer className="cockpit-arc-bottom relative z-30 shrink-0 flex flex-col items-center gap-1.5 pt-1.5 pb-0.5">
        {/* Badge discreto de informe CLI guardado */}
        <AnimatePresence>
          {cliJobBadge && !isListening && (
            <motion.div
              key="cli-job-badge"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="max-w-xl px-3.5 py-0.5 rounded-full border border-emerald-400/45 bg-emerald-500/15 text-emerald-200 font-mono-tech text-[11px] tracking-wider"
            >
              {cliJobBadge}
            </motion.div>
          )}
        </AnimatePresence>
        {/* Subtítulo holográfico vivo sin asteriscos literales */}
        <AnimatePresence mode="wait">
          {isListening ? (
            <motion.div
              key="listening"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="max-w-xl px-4 py-1 rounded-full holo-glass-3d font-mono-tech text-xs sm:text-sm tracking-wide"
              style={{ color: activeTheme.secondary }}
            >
              {interimTranscript || 'Escuchando...'}
            </motion.div>
          ) : isProcessing ? (
            <motion.div
              key="processing"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="max-w-xl px-4 py-1 rounded-full holo-glass-3d font-mono-tech text-xs tracking-wider"
              style={{ color: activeTheme.secondary }}
            >
              {isTranscribing
                ? 'Transcribiendo voz...'
                : effectiveAgentStatus === 'running_skill' && activeSkill
                  ? `Ejecutando herramienta: ${activeSkill}...`
                  : 'GÉNESIS está procesando tu solicitud...'}
            </motion.div>
          ) : (
            showReplySubtitle &&
            latestLiveReply && (
              <motion.div
                key={latestLiveReply.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                transition={{ duration: 0.25 }}
                className="max-w-2xl w-full px-4 py-1 rounded-xl holo-glass-3d text-center"
              >
                <p className="text-xs sm:text-[13px] text-slate-200 leading-snug line-clamp-2">
                  {renderCleanSubtitle(latestLiveReply.content)}
                </p>
                {latestLiveReply.toolsUsed &&
                  latestLiveReply.toolsUsed.length > 0 && (
                    <div className="mt-0.5 flex items-center justify-center gap-1.5 flex-wrap">
                      {latestLiveReply.toolsUsed.map((tool) => (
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

        {/* Barra de comandos siempre accesible + controles de voz */}
        <div className="w-full max-w-4xl flex flex-wrap items-center justify-center gap-2">
          <motion.button
            type="button"
            disabled={isMicDisabled}
            onClick={() => {
              clearAutoListenTimer()
              toggleListening()
            }}
            title={
              !isVoiceSupported
                ? 'Tu navegador no soporta captura de audio'
                : isTranscribing
                  ? 'Transcribiendo voz...'
                  : isListening
                    ? 'Detener y enviar ahora'
                    : 'Hablar con GÉNESIS'
            }
            style={{
              borderColor: activeTheme.secondary,
              backgroundColor: activeTheme.softBg,
              color: activeTheme.secondary,
              boxShadow: `0 0 22px ${activeTheme.glow}`,
            }}
            animate={isListening ? { scale: [1, 1.09, 1] } : undefined}
            transition={
              isListening
                ? { duration: 1.15, repeat: Infinity, ease: 'easeInOut' }
                : undefined
            }
            className="w-11 h-11 rounded-full border flex items-center justify-center transition-colors duration-500 cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isListening ? (
              <MicOff className="w-5 h-5" />
            ) : (
              <Mic className="w-5 h-5" />
            )}
          </motion.button>

          <form
            onSubmit={handleQuickCommandSubmit}
            className="flex-1 min-w-[200px] max-w-md flex items-center gap-1.5 px-3 py-1.5 rounded-full holo-glass-3d"
          >
            <input
              type="text"
              value={quickCommand}
              onChange={(e) => setQuickCommand(e.target.value)}
              placeholder={
                connectionState === 'connected'
                  ? 'Escribe un comando para GÉNESIS...'
                  : 'Esperando conexión con el backend...'
              }
              disabled={connectionState !== 'connected' || isProcessing}
              className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!canSendQuickCommand}
              title="Enviar comando"
              className="p-1.5 rounded-full border border-cyan-400/40 bg-cyan-500/20 text-cyan-100 hover:bg-cyan-500/30 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>

          {isListening && (
            <>
              <button
                type="button"
                onClick={stopListening}
                title="Enviar audio ahora"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-emerald-400/55 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30 font-mono-tech text-xs tracking-wider transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Enviar</span>
              </button>

              <button
                type="button"
                onClick={handleManualCancelListening}
                title="Cancelar dictado"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-rose-400/50 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25 font-mono-tech text-xs tracking-wider transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancelar</span>
              </button>
            </>
          )}

          {isSpeaking && (
            <button
              type="button"
              onClick={handleManualStopSpeaking}
              title="Detener audio de GÉNESIS"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-emerald-400/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 font-mono-tech text-xs tracking-wider transition-colors cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Detener voz</span>
            </button>
          )}

          {isVoiceSupported && (
            <>
              <button
                type="button"
                onClick={handleToggleAutoListen}
                title={
                  isAutoListenEnabled
                    ? 'Modo conversación continua activo: el micrófono se reabre tras cada respuesta de GÉNESIS'
                    : 'Modo manual: pulsa el micrófono cuando quieras hablar'
                }
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border font-mono-tech text-[11px] tracking-wider transition-colors cursor-pointer ${
                  isAutoListenEnabled
                    ? 'border-cyan-400/45 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
                    : 'border-slate-600/60 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                }`}
              >
                <AudioLines className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Conversación:</span>
                <span>{isAutoListenEnabled ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleStandby}
                title={
                  wakeWordAvailable === false
                    ? "Escucha pasiva: doble aplauso activo (wake word 'Génesis' no disponible en backend)"
                    : "Escucha pasiva: di 'Génesis' o haz doble aplauso"
                }
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border font-mono-tech text-[11px] tracking-wider transition-colors cursor-pointer ${
                  isStandbyEnabled
                    ? isStandbyActive
                      ? 'border-violet-400/55 bg-violet-500/20 text-violet-200 hover:bg-violet-500/30'
                      : 'border-violet-400/35 bg-violet-500/10 text-violet-300/80 hover:bg-violet-500/20'
                    : 'border-slate-600/60 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Ear className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Standby:</span>
                <span>{isStandbyEnabled ? 'ON' : 'OFF'}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setIsConsoleOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full holo-glass-3d text-slate-100 hover:brightness-110 font-mono-tech text-[11px] tracking-wider transition-all cursor-pointer"
          >
            <Terminal className="w-3.5 h-3.5" style={{ color: activeTheme.secondary }} />
            <span>Historial</span>
          </button>
        </div>
      </footer>

      {/* Drawer flotante de Consola / Historial completo */}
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
