import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { VoiceOption } from '../../domain/entities/voice'
import {
  getVoices,
  isRequestCanceled,
  synthesizeSpeech,
} from '../../infrastructure/http/genesisApiClient'
import { BrowserVoiceAdapter } from '../../infrastructure/voice/browserVoiceAdapter'
import {
  isNativeVoiceCaptureSupported,
  transcribeAudioBlob,
  VoiceRecorderController,
} from './voiceRecorder'

const VOICE_ENABLED_KEY = 'genesis_voice_enabled'
const VOICE_ID_KEY = 'genesis_voice_id'
const FALLBACK_DEFAULT_VOICE = 'es-CO-SalomeNeural'
const SPEAK_DEDUP_WINDOW_MS = 3200

function computeSpeakKey(text: string, messageId?: string): string {
  const cleanId = (messageId || '').trim()
  if (cleanId) return `id:${cleanId}`
  const normalized = text.trim().replace(/\s+/g, ' ').toLowerCase()
  let hash = 5381
  for (let i = 0; i < normalized.length; i++) {
    hash = ((hash << 5) + hash) ^ normalized.charCodeAt(i)
  }
  return `txt:${(hash >>> 0).toString(36)}:${normalized.length}`
}

export interface UseGenesisVoiceOptions {
  onTranscriptReady: (text: string) => void
  silenceStopMs?: number
}

export interface UseGenesisVoiceResult {
  isSupported: boolean
  isListening: boolean
  isTranscribing: boolean
  isSpeaking: boolean
  audioLevelRef: RefObject<number>
  isVoiceEnabled: boolean
  interimTranscript: string
  voices: VoiceOption[]
  selectedVoice: string
  voiceError: string | null
  startListening: () => void
  toggleListening: () => void
  stopListening: () => void
  cancelListening: () => void
  speak: (text: string, messageId?: string) => Promise<void>
  stopSpeaking: () => void
  toggleVoiceEnabled: () => void
  setSelectedVoice: (voiceId: string) => void
}

function readStoredVoiceEnabled(): boolean {
  try {
    const raw = localStorage.getItem(VOICE_ENABLED_KEY)
    if (raw === null) return true
    return raw === 'true'
  } catch {
    return true
  }
}

function readStoredVoiceId(): string {
  try {
    return localStorage.getItem(VOICE_ID_KEY) || FALLBACK_DEFAULT_VOICE
  } catch {
    return FALLBACK_DEFAULT_VOICE
  }
}

/**
 * Elimina emojis Unicode y selectores de variación antes de sintetizar voz.
 */
export function stripEmojisForSpeech(text: string): string {
  return text
    .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

/**
 * Limpia Markdown básico, emojis y divide en oraciones hablables sin cortar
 * abreviaturas, horas (a. m. / p. m.) ni números/versiones decimales.
 */
export function splitTextForSpeech(rawText: string): string[] {
  let cleaned = stripEmojisForSpeech(rawText)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/(\*\*|__|\*|_)/g, '')
    .replace(/\r\n/g, '\n')
    .trim()

  if (!cleaned) return []

  // Proteger puntos en decimales/versiones (ej. 18.0, v0.1.0), horas (a. m., p. m.) y abreviaturas comunes
  const DOT_PLACEHOLDER = '\uE000'
  cleaned = cleaned
    .replace(/(\d)\.(\d)/g, `$1${DOT_PLACEHOLDER}$2`)
    .replace(/\b(a|p)\.\s*m\./gi, (m) => m.replace(/\./g, DOT_PLACEHOLDER))
    .replace(
      /\b(Dr|Dra|Sr|Sra|Srta|Ing|Lic|Prof|etc|ej|pág|núm|vs|Ud|Uds)\./gi,
      `$1${DOT_PLACEHOLDER}`,
    )

  // Dividir por saltos de línea y puntuación final de oración
  const rawSegments = cleaned
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) =>
      s
        .replace(new RegExp(DOT_PLACEHOLDER, 'g'), '.')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter(Boolean)

  if (rawSegments.length <= 1) {
    return rawSegments
  }

  // Mantener la primera frase ágil; agrupar fragmentos posteriores muy cortos (< 25 chars)
  const merged: string[] = [rawSegments[0]]
  let pendingShort = ''

  for (let i = 1; i < rawSegments.length; i++) {
    const candidate = pendingShort
      ? `${pendingShort} ${rawSegments[i]}`
      : rawSegments[i]

    if (candidate.length < 25 && i < rawSegments.length - 1) {
      pendingShort = candidate
    } else {
      merged.push(candidate)
      pendingShort = ''
    }
  }

  if (pendingShort) {
    merged[merged.length - 1] = `${merged[merged.length - 1]} ${pendingShort}`
  }

  return merged
}

export function useGenesisVoice({
  onTranscriptReady,
  silenceStopMs,
}: UseGenesisVoiceOptions): UseGenesisVoiceResult {
  const adapterRef = useRef<BrowserVoiceAdapter | null>(null)
  if (!adapterRef.current) {
    adapterRef.current = new BrowserVoiceAdapter()
  }

  const recorderRef = useRef<VoiceRecorderController | null>(null)
  if (!recorderRef.current) {
    recorderRef.current = new VoiceRecorderController()
  }

  const onTranscriptRef = useRef(onTranscriptReady)
  onTranscriptRef.current = onTranscriptReady

  const silenceStopMsRef = useRef(silenceStopMs)
  silenceStopMsRef.current = silenceStopMs

  const playbackRunIdRef = useRef(0)
  const abortControllerRef = useRef<AbortController | null>(null)
  const transcribeAbortRef = useRef<AbortController | null>(null)
  const activeSpeakKeyRef = useRef<string | null>(null)
  const recentSpeakKeysRef = useRef<Map<string, number>>(new Map())
  const audioLevelRef = useRef<number>(0)

  const [isSupported] = useState<boolean>(() => isNativeVoiceCaptureSupported())
  const [isListening, setIsListening] = useState(false)
  const [isTranscribing, setIsTranscribing] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isVoiceEnabled, setIsVoiceEnabled] = useState<boolean>(() =>
    readStoredVoiceEnabled(),
  )
  const [interimTranscript, setInterimTranscript] = useState('')
  const [voices, setVoices] = useState<VoiceOption[]>([])
  const [selectedVoice, setSelectedVoiceState] = useState<string>(() =>
    readStoredVoiceId(),
  )
  const [voiceError, setVoiceError] = useState<string | null>(null)

  const isVoiceEnabledRef = useRef(isVoiceEnabled)
  isVoiceEnabledRef.current = isVoiceEnabled

  const selectedVoiceRef = useRef(selectedVoice)
  selectedVoiceRef.current = selectedVoice

  const stopSpeaking = useCallback(() => {
    playbackRunIdRef.current += 1
    activeSpeakKeyRef.current = null
    audioLevelRef.current = 0
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
    }
    adapterRef.current?.stopSpeaking()
    setIsSpeaking(false)
  }, [])

  // Muestreo ligero de amplitud Web Audio API solo mientras habla (0 re-renders por frame)
  useEffect(() => {
    if (!isSpeaking) {
      audioLevelRef.current = 0
      return
    }

    let rafId = 0
    let active = true

    const sampleLoop = () => {
      if (!active) return
      if (document.hidden) {
        audioLevelRef.current = 0
        rafId = 0
        return
      }
      const raw = adapterRef.current?.readAudioLevel() ?? 0
      // Suavizado ligero para evitar saltos bruscos
      audioLevelRef.current = audioLevelRef.current * 0.45 + raw * 0.55
      rafId = requestAnimationFrame(sampleLoop)
    }

    const onVisibilityChange = () => {
      if (document.hidden) {
        audioLevelRef.current = 0
        if (rafId) {
          cancelAnimationFrame(rafId)
          rafId = 0
        }
      } else if (active && !rafId) {
        rafId = requestAnimationFrame(sampleLoop)
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    if (!document.hidden) {
      rafId = requestAnimationFrame(sampleLoop)
    }

    return () => {
      active = false
      document.removeEventListener('visibilitychange', onVisibilityChange)
      cancelAnimationFrame(rafId)
      audioLevelRef.current = 0
    }
  }, [isSpeaking])

  useEffect(() => {
    let isMounted = true

    getVoices()
      .then((catalog) => {
        if (!isMounted) return
        setVoices(catalog.voices)
        const stored = readStoredVoiceId()
        const validStored = catalog.voices.some((v) => v.id === stored)
        const resolved = validStored
          ? stored
          : catalog.defaultVoice || FALLBACK_DEFAULT_VOICE
        setSelectedVoiceState(resolved)
        selectedVoiceRef.current = resolved
      })
      .catch(() => {
        if (!isMounted) return
        setSelectedVoiceState((prev) => prev || FALLBACK_DEFAULT_VOICE)
      })

    return () => {
      isMounted = false
      playbackRunIdRef.current += 1
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
        abortControllerRef.current = null
      }
      if (transcribeAbortRef.current) {
        transcribeAbortRef.current.abort()
        transcribeAbortRef.current = null
      }
      recorderRef.current?.dispose()
      adapterRef.current?.stopSpeaking()
    }
  }, [])

  const stopListening = useCallback(() => {
    const recorder = recorderRef.current
    if (!recorder || !isListening) return
    recorder.stop({ commit: true })
    setIsListening(false)
    setInterimTranscript('')
  }, [isListening])

  const cancelListening = useCallback(() => {
    if (transcribeAbortRef.current) {
      transcribeAbortRef.current.abort()
      transcribeAbortRef.current = null
    }
    recorderRef.current?.cancel()
    setIsListening(false)
    setIsTranscribing(false)
    setInterimTranscript('')
  }, [])

  const startListening = useCallback(() => {
    const recorder = recorderRef.current
    if (!recorder || isListening || isTranscribing) return

    // Barge-in instantáneo: abortar TTS en curso antes de escuchar
    stopSpeaking()
    if (transcribeAbortRef.current) {
      transcribeAbortRef.current.abort()
      transcribeAbortRef.current = null
    }
    setVoiceError(null)
    setInterimTranscript('')
    setIsListening(true)

    void recorder.start({
      silenceStopMs: silenceStopMsRef.current,
      onSpeechDetected: () => {
        setInterimTranscript('Capturando voz...')
      },
      onRecordingComplete: (blob, filename) => {
        setIsListening(false)
        setInterimTranscript('')
        setIsTranscribing(true)

        const controller = new AbortController()
        transcribeAbortRef.current = controller

        void transcribeAudioBlob(blob, filename, controller.signal)
          .then((text) => {
            if (transcribeAbortRef.current !== controller) return
            if (text) {
              onTranscriptRef.current(text)
            }
          })
          .catch((err) => {
            if (err instanceof DOMException && err.name === 'AbortError') {
              return
            }
            if (transcribeAbortRef.current !== controller) return
            const message =
              err instanceof Error && err.message
                ? err.message
                : 'No se pudo transcribir el audio.'
            setVoiceError(message)
          })
          .finally(() => {
            if (transcribeAbortRef.current === controller) {
              transcribeAbortRef.current = null
              setIsTranscribing(false)
            }
          })
      },
      onRecordingCanceled: () => {
        setIsListening(false)
        setInterimTranscript('')
      },
      onError: (msg) => {
        setVoiceError(msg)
        setIsListening(false)
        setInterimTranscript('')
      },
    })
  }, [isListening, isTranscribing, stopSpeaking])

  const toggleListening = useCallback(() => {
    if (isTranscribing) return
    if (isListening) {
      // Corte manual: detiene la grabación y transcribe lo capturado hasta ahora
      stopListening()
      return
    }
    startListening()
  }, [isListening, isTranscribing, startListening, stopListening])

  const speak = useCallback(
    async (text: string, messageId?: string) => {
      const adapter = adapterRef.current
      if (!isVoiceEnabledRef.current || !adapter) return

      const chunks = splitTextForSpeech(text)
      if (chunks.length === 0) return

      // Candado determinista de deduplicación (StrictMode / re-renders / eventos repetidos)
      const speakKey = computeSpeakKey(chunks.join(' '), messageId)
      const now = Date.now()
      for (const [k, ts] of recentSpeakKeysRef.current.entries()) {
        if (now - ts > SPEAK_DEDUP_WINDOW_MS) {
          recentSpeakKeysRef.current.delete(k)
        }
      }
      const lastTs = recentSpeakKeysRef.current.get(speakKey)
      if (
        activeSpeakKeyRef.current === speakKey ||
        (lastTs !== undefined && now - lastTs < SPEAK_DEDUP_WINDOW_MS)
      ) {
        console.debug('[GENESIS TTS] Bloqueado disparo duplicado en speak():', {
          speakKey,
          preview: text.slice(0, 48),
        })
        return
      }

      stopSpeaking()
      activeSpeakKeyRef.current = speakKey
      recentSpeakKeysRef.current.set(speakKey, now)

      const controller = new AbortController()
      abortControllerRef.current = controller
      const runId = playbackRunIdRef.current
      const voiceId = selectedVoiceRef.current

      const isAborted = () =>
        runId !== playbackRunIdRef.current ||
        controller.signal.aborted ||
        !isVoiceEnabledRef.current

      setVoiceError(null)

      // Mapa de promesas pre-cargadas para mantener siempre 1 frase adelantada
      const prefetchMap = new Map<number, Promise<Blob>>()
      const ensurePrefetch = (index: number) => {
        if (index < chunks.length && !prefetchMap.has(index)) {
          prefetchMap.set(
            index,
            synthesizeSpeech(chunks[index], voiceId, controller.signal),
          )
        }
      }

      // Pre-carga inicial: frase 0 y frase 1 en paralelo
      ensurePrefetch(0)
      ensurePrefetch(1)

      let startedSpeaking = false

      for (let i = 0; i < chunks.length; i++) {
        if (isAborted()) return

        // Asegurar la siguiente frase pre-cargada mientras reproducimos la actual
        ensurePrefetch(i + 1)

        let audioBlob: Blob
        try {
          audioBlob = await prefetchMap.get(i)!
        } catch (err) {
          if (isAborted() || isRequestCanceled(err)) {
            return
          }
          // Fallback automático con el texto restante para que GÉNESIS nunca se quede muda
          const remainingText = chunks.slice(i).join(' ')
          setVoiceError('Usando voz local de respaldo del navegador.')
          adapter.speakFallback(remainingText, {
            onStart: () => {
              if (!isAborted()) setIsSpeaking(true)
            },
            onEnd: () => {
              if (runId === playbackRunIdRef.current) {
                setIsSpeaking(false)
              }
            },
          })
          return
        }

        if (isAborted()) return

        if (!startedSpeaking) {
          startedSpeaking = true
          setIsSpeaking(true)
        }

        await adapter.playAudioBlob(audioBlob, {
          onError: (msg) => {
            if (!isAborted()) setVoiceError(msg)
          },
        })

        if (isAborted()) return
      }

      if (runId === playbackRunIdRef.current) {
        setIsSpeaking(false)
        if (activeSpeakKeyRef.current === speakKey) {
          activeSpeakKeyRef.current = null
        }
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null
        }
      }
    },
    [stopSpeaking],
  )

  const toggleVoiceEnabled = useCallback(() => {
    setIsVoiceEnabled((prev) => {
      const next = !prev
      isVoiceEnabledRef.current = next
      try {
        localStorage.setItem(VOICE_ENABLED_KEY, String(next))
      } catch {
        // Ignore storage errors
      }
      if (!next) {
        stopSpeaking()
      }
      return next
    })
  }, [stopSpeaking])

  const setSelectedVoice = useCallback((voiceId: string) => {
    setSelectedVoiceState(voiceId)
    selectedVoiceRef.current = voiceId
    try {
      localStorage.setItem(VOICE_ID_KEY, voiceId)
    } catch {
      // Ignore storage errors
    }
  }, [])

  return {
    isSupported,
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
  }
}
