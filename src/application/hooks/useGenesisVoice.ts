import { useCallback, useEffect, useRef, useState } from 'react'
import type { VoiceOption } from '../../domain/entities/voice'
import {
  getVoices,
  synthesizeSpeech,
} from '../../infrastructure/http/genesisApiClient'
import { BrowserVoiceAdapter } from '../../infrastructure/voice/browserVoiceAdapter'

const VOICE_ENABLED_KEY = 'genesis_voice_enabled'
const VOICE_ID_KEY = 'genesis_voice_id'
const FALLBACK_DEFAULT_VOICE = 'es-CO-GonzaloNeural'

export interface UseGenesisVoiceOptions {
  onTranscriptReady: (text: string) => void
}

export interface UseGenesisVoiceResult {
  isSupported: boolean
  isListening: boolean
  isSpeaking: boolean
  isVoiceEnabled: boolean
  interimTranscript: string
  voices: VoiceOption[]
  selectedVoice: string
  voiceError: string | null
  toggleListening: () => void
  speak: (text: string) => Promise<void>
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

export function useGenesisVoice({
  onTranscriptReady,
}: UseGenesisVoiceOptions): UseGenesisVoiceResult {
  const adapterRef = useRef<BrowserVoiceAdapter | null>(null)
  if (!adapterRef.current) {
    adapterRef.current = new BrowserVoiceAdapter()
  }

  const onTranscriptRef = useRef(onTranscriptReady)
  onTranscriptRef.current = onTranscriptReady

  const [isSupported] = useState<boolean>(() =>
    adapterRef.current ? adapterRef.current.isRecognitionSupported() : false,
  )
  const [isListening, setIsListening] = useState(false)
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
      adapterRef.current?.stopListening()
      adapterRef.current?.stopSpeaking()
    }
  }, [])

  const stopSpeaking = useCallback(() => {
    adapterRef.current?.stopSpeaking()
    setIsSpeaking(false)
  }, [])

  const toggleListening = useCallback(() => {
    const adapter = adapterRef.current
    if (!adapter) return

    if (isListening) {
      adapter.stopListening()
      setIsListening(false)
      setInterimTranscript('')
      return
    }

    // Barge-in: cortar audio si GÉNESIS está hablando
    adapter.stopSpeaking()
    setIsSpeaking(false)
    setVoiceError(null)
    setInterimTranscript('')
    setIsListening(true)

    adapter.startListening({
      lang: 'es-CO',
      onInterim: (text) => {
        setInterimTranscript(text)
      },
      onFinal: (text) => {
        setInterimTranscript('')
        if (text.trim()) {
          onTranscriptRef.current(text.trim())
        }
      },
      onEnd: () => {
        setIsListening(false)
        setInterimTranscript('')
      },
      onError: (msg) => {
        setVoiceError(msg)
        setIsListening(false)
        setInterimTranscript('')
      },
    })
  }, [isListening])

  const speak = useCallback(async (text: string) => {
    const cleaned = text.trim()
    if (!isVoiceEnabledRef.current || !cleaned || !adapterRef.current) return

    const adapter = adapterRef.current
    setVoiceError(null)

    try {
      const audioBlob = await synthesizeSpeech(cleaned, selectedVoiceRef.current)
      if (!isVoiceEnabledRef.current) return
      await adapter.playAudioBlob(audioBlob, {
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
        onError: (msg) => {
          setVoiceError(msg)
          setIsSpeaking(false)
        },
      })
    } catch {
      if (!isVoiceEnabledRef.current) return
      setVoiceError('Usando voz local de respaldo del navegador.')
      adapter.speakFallback(cleaned, {
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      })
    }
  }, [])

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
        adapterRef.current?.stopSpeaking()
        setIsSpeaking(false)
      }
      return next
    })
  }, [])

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
  }
}
