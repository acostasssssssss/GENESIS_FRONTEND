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
  onInterim: (text: string) => void
  onFinal: (text: string) => void
  onEnd: () => void
  onError: (msg: string) => void
}

export interface AudioPlaybackCallbacks {
  onStart?: () => void
  onEnd?: () => void
  onError?: (msg: string) => void
}

export class BrowserVoiceAdapter {
  private recognition: SpeechRecognitionInstance | null = null
  private currentAudio: HTMLAudioElement | null = null
  private currentObjectUrl: string | null = null

  private getRecognitionCtor(): SpeechRecognitionConstructor | null {
    if (typeof window === 'undefined') return null
    const win = window as WindowWithSpeechRecognition
    return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null
  }

  isRecognitionSupported(): boolean {
    return this.getRecognitionCtor() !== null
  }

  startListening(options: StartListeningOptions): void {
    const Ctor = this.getRecognitionCtor()
    if (!Ctor) {
      options.onError('El navegador no soporta reconocimiento de voz.')
      return
    }

    this.stopListening()

    const recognition = new Ctor()
    recognition.lang = options.lang ?? 'es-CO'
    recognition.continuous = false
    recognition.interimResults = true

    let finalTranscript = ''

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let interim = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        const text = result[0]?.transcript ?? ''
        if (result.isFinal) {
          finalTranscript += `${text} `
        } else {
          interim += text
        }
      }
      const preview = `${finalTranscript}${interim}`.trim()
      if (preview) {
        options.onInterim(preview)
      }
    }

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      if (event.error === 'aborted' || event.error === 'no-speech') {
        return
      }
      options.onError(`Error de micrófono: ${event.error}`)
    }

    recognition.onend = () => {
      this.recognition = null
      const cleaned = finalTranscript.trim()
      if (cleaned) {
        options.onFinal(cleaned)
      }
      options.onEnd()
    }

    this.recognition = recognition
    try {
      recognition.start()
    } catch {
      this.recognition = null
      options.onError('No se pudo iniciar el reconocimiento de voz.')
      options.onEnd()
    }
  }

  stopListening(): void {
    if (this.recognition) {
      try {
        this.recognition.stop()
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

  async playAudioBlob(
    blob: Blob,
    callbacks: AudioPlaybackCallbacks = {},
  ): Promise<void> {
    this.stopSpeaking()

    const objectUrl = URL.createObjectURL(blob)
    const audio = new Audio(objectUrl)
    this.currentAudio = audio
    this.currentObjectUrl = objectUrl

    const cleanup = () => {
      if (this.currentObjectUrl === objectUrl) {
        URL.revokeObjectURL(objectUrl)
        this.currentObjectUrl = null
      }
      if (this.currentAudio === audio) {
        this.currentAudio = null
      }
    }

    audio.onended = () => {
      cleanup()
      callbacks.onEnd?.()
    }

    audio.onerror = () => {
      cleanup()
      callbacks.onError?.('Error reproduciendo el audio de respuesta.')
      callbacks.onEnd?.()
    }

    try {
      callbacks.onStart?.()
      await audio.play()
    } catch {
      cleanup()
      callbacks.onError?.(
        'El navegador bloqueó la reproducción automática de audio.',
      )
      callbacks.onEnd?.()
    }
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
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
  }
}
