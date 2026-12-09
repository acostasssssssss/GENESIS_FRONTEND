interface SpeechRecognitionAlternativeLike {
  transcript: string
}

interface SpeechRecognitionResultLike {
  isFinal: boolean
  0: SpeechRecognitionAlternativeLike
}

interface SpeechRecognitionEventLike {
  resultIndex: number
  results: {
    length: number
    [index: number]: SpeechRecognitionResultLike
  }
}

interface SpeechRecognitionErrorEventLike {
  error: string
}

interface SpeechRecognitionInstance {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance

interface WindowWithSpeechRecognition extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor
  webkitSpeechRecognition?: SpeechRecognitionConstructor
}

export interface StartListeningOptions {
  lang?: string
  silenceTimeoutMs?: number
  onInterim: (text: string) => void
  onFinal: (text: string) => void
  onEnd: () => void
  onError: (msg: string) => void
}

export interface StopListeningOptions {
  commit?: boolean
}

export interface AudioPlaybackCallbacks {
  onStart?: () => void
  onEnd?: () => void
  onError?: (msg: string) => void
}

const DEFAULT_SILENCE_TIMEOUT_MS = 2400

export class BrowserVoiceAdapter {
  private recognition: SpeechRecognitionInstance | null = null
  private currentAudio: HTMLAudioElement | null = null
  private currentObjectUrl: string | null = null
  private currentPlaybackResolver: (() => void) | null = null

  private audioCtx: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private sourceNode: MediaElementAudioSourceNode | null = null
  private freqData: Uint8Array<ArrayBuffer> | null = null

  private silenceTimer: ReturnType<typeof setTimeout> | null = null
  private finalTranscript = ''
  private interimTranscript = ''
  private hasDeliveredFinal = false
  private discardOnStop = false
  private activeOptions: StartListeningOptions | null = null

  private getRecognitionCtor(): SpeechRecognitionConstructor | null {
    if (typeof window === 'undefined') return null
    const win = window as WindowWithSpeechRecognition
    return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null
  }

  isRecognitionSupported(): boolean {
    return this.getRecognitionCtor() !== null
  }

  private clearSilenceTimer(): void {
    if (this.silenceTimer !== null) {
      clearTimeout(this.silenceTimer)
      this.silenceTimer = null
    }
  }

  private getAccumulatedText(): string {
    return [this.finalTranscript.trim(), this.interimTranscript.trim()]
      .filter(Boolean)
      .join(' ')
      .trim()
  }

  private deliverFinalOnce(): void {
    if (this.hasDeliveredFinal || this.discardOnStop) return
    const fullText = this.getAccumulatedText()
    if (!fullText) return
    this.hasDeliveredFinal = true
    this.activeOptions?.onFinal(fullText)
  }

  startListening(options: StartListeningOptions): void {
    const Ctor = this.getRecognitionCtor()
    if (!Ctor) {
      options.onError('El navegador no soporta reconocimiento de voz.')
      return
    }

    this.stopListening({ commit: false })

    const recognition = new Ctor()
    recognition.lang = options.lang ?? 'es-CO'
    recognition.continuous = true
    recognition.interimResults = true

    const silenceTimeoutMs =
      options.silenceTimeoutMs ?? DEFAULT_SILENCE_TIMEOUT_MS

    this.finalTranscript = ''
    this.interimTranscript = ''
    this.hasDeliveredFinal = false
    this.discardOnStop = false
    this.activeOptions = options

    const scheduleSilenceCommit = () => {
      this.clearSilenceTimer()
      this.silenceTimer = setTimeout(() => {
        this.silenceTimer = null
        if (this.getAccumulatedText()) {
          this.stopListening({ commit: true })
        }
      }, silenceTimeoutMs)
    }

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let interim = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        const text = result[0]?.transcript ?? ''
        if (result.isFinal) {
          this.finalTranscript = [this.finalTranscript.trim(), text.trim()]
            .filter(Boolean)
            .join(' ')
        } else {
          interim += text
        }
      }
      this.interimTranscript = interim.trim()

      const fullText = this.getAccumulatedText()
      if (fullText) {
        options.onInterim(fullText)
        scheduleSilenceCommit()
      }
    }

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      this.clearSilenceTimer()
      if (event.error === 'aborted' || event.error === 'no-speech') {
        return
      }
      options.onError(`Error de micrófono: ${event.error}`)
    }

    recognition.onend = () => {
      this.clearSilenceTimer()
      this.recognition = null
      if (!this.discardOnStop && !this.hasDeliveredFinal) {
        this.deliverFinalOnce()
      }
      this.finalTranscript = ''
      this.interimTranscript = ''
      const endedOptions = this.activeOptions
      this.activeOptions = null
      endedOptions?.onEnd()
    }

    this.recognition = recognition
    try {
      recognition.start()
    } catch {
      this.clearSilenceTimer()
      this.recognition = null
      this.activeOptions = null
      options.onError('No se pudo iniciar el reconocimiento de voz.')
      options.onEnd()
    }
  }

  stopListening(options: StopListeningOptions = { commit: true }): void {
    const commit = options.commit ?? true
    this.clearSilenceTimer()

    if (!commit) {
      this.discardOnStop = true
      this.finalTranscript = ''
      this.interimTranscript = ''
    } else {
      this.deliverFinalOnce()
    }

    if (this.recognition) {
      try {
        if (commit) {
          this.recognition.stop()
        } else {
          this.recognition.abort()
        }
      } catch {
        try {
          this.recognition.abort()
        } catch {
          // Ignore already stopped recognition
        }
      }
      this.recognition = null
    }
  }

  private disconnectAudioAnalyser(): void {
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect()
      } catch {
        // Ignore already disconnected node
      }
      this.sourceNode = null
    }
  }

  private attachAudioAnalyser(audio: HTMLAudioElement): void {
    if (typeof window === 'undefined') return
    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!AudioCtxCtor) return

    try {
      this.disconnectAudioAnalyser()
      if (!this.audioCtx || this.audioCtx.state === 'closed') {
        this.audioCtx = new AudioCtxCtor()
      }
      if (!this.analyser) {
        const analyser = this.audioCtx.createAnalyser()
        analyser.fftSize = 64
        analyser.smoothingTimeConstant = 0.8
        analyser.connect(this.audioCtx.destination)
        this.analyser = analyser
        this.freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount))
      }
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume().catch(() => {
          // Fallback silencioso ante políticas de autoplay
        })
      }
      const source = this.audioCtx.createMediaElementSource(audio)
      source.connect(this.analyser)
      this.sourceNode = source
    } catch {
      // Fallback silencioso: el audio sigue reproduciéndose aunque Web Audio falle
      this.disconnectAudioAnalyser()
    }
  }

  readAudioLevel(): number {
    if (
      !this.analyser ||
      !this.freqData ||
      !this.currentAudio ||
      this.currentAudio.paused ||
      (typeof document !== 'undefined' && document.hidden)
    ) {
      return 0
    }
    try {
      this.analyser.getByteFrequencyData(this.freqData)
      let sum = 0
      const len = this.freqData.length
      if (len === 0) return 0
      for (let i = 0; i < len; i++) {
        sum += this.freqData[i]
      }
      const avg = sum / (len * 255)
      // Escalar suavemente para que la voz normal oscile de forma expresiva entre 0.0 y 1.0
      return Math.max(0, Math.min(1, avg * 2.2))
    } catch {
      return 0
    }
  }

  async playAudioBlob(
    blob: Blob,
    callbacks: AudioPlaybackCallbacks = {},
  ): Promise<void> {
    this.stopSpeaking()

    const objectUrl = URL.createObjectURL(blob)
    const audio = new Audio(objectUrl)
    this.currentAudio = audio
    this.currentObjectUrl = objectUrl
    this.attachAudioAnalyser(audio)

    await new Promise<void>((resolve) => {
      let settled = false

      const finish = (notifyEnd: boolean) => {
        if (settled) return
        settled = true
        this.disconnectAudioAnalyser()
        if (this.currentPlaybackResolver === resolveStop) {
          this.currentPlaybackResolver = null
        }
        if (this.currentObjectUrl === objectUrl) {
          URL.revokeObjectURL(objectUrl)
          this.currentObjectUrl = null
        }
        if (this.currentAudio === audio) {
          audio.onended = null
          audio.onerror = null
          this.currentAudio = null
        }
        if (notifyEnd) {
          callbacks.onEnd?.()
        }
        resolve()
      }

      const resolveStop = () => finish(false)
      this.currentPlaybackResolver = resolveStop

      audio.onended = () => {
        finish(true)
      }

      audio.onerror = () => {
        callbacks.onError?.('Error reproduciendo el audio de respuesta.')
        finish(true)
      }

      callbacks.onStart?.()
      audio.play().catch(() => {
        callbacks.onError?.(
          'El navegador bloqueó la reproducción automática de audio.',
        )
        finish(true)
      })
    })
  }

  speakFallback(
    text: string,
    callbacks: { onStart?: () => void; onEnd?: () => void } = {},
  ): void {
    this.stopSpeaking()

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      callbacks.onEnd?.()
      return
    }

    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'es-CO'

    const voices = window.speechSynthesis.getVoices()
    const spanishVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('es-co')) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('es'))
    if (spanishVoice) {
      utterance.voice = spanishVoice
    }

    utterance.onstart = () => callbacks.onStart?.()
    utterance.onend = () => callbacks.onEnd?.()
    utterance.onerror = () => callbacks.onEnd?.()

    window.speechSynthesis.speak(utterance)
  }

  stopSpeaking(): void {
    this.disconnectAudioAnalyser()
    if (this.currentAudio) {
      this.currentAudio.onended = null
      this.currentAudio.onerror = null
      this.currentAudio.pause()
      this.currentAudio.src = ''
      this.currentAudio = null
    }
    if (this.currentObjectUrl) {
      URL.revokeObjectURL(this.currentObjectUrl)
      this.currentObjectUrl = null
    }
    if (this.currentPlaybackResolver) {
      const resolver = this.currentPlaybackResolver
      this.currentPlaybackResolver = null
      resolver()
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
  }
}
