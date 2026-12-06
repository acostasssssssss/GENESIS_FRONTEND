import { env } from '../../infrastructure/config/env'

export const VAD_RMS_THRESHOLD = 0.018
export const VAD_SILENCE_STOP_MS = 2200
export const VAD_NO_SPEECH_TIMEOUT_MS = 10000
export const MAX_RECORDING_MS = 60000

const PREFERRED_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/mp4',
] as const

interface WindowWithWebkitAudioContext extends Window {
  webkitAudioContext?: typeof AudioContext
}

export interface VoiceRecorderCallbacks {
  silenceStopMs?: number
  onSpeechDetected?: () => void
  onRecordingComplete: (blob: Blob, filename: string) => void
  onRecordingCanceled: (reason: 'manual' | 'no_speech') => void
  onError: (message: string) => void
}

export function isNativeVoiceCaptureSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  )
}

function selectPreferredAudioMimeType(): string {
  if (
    typeof MediaRecorder === 'undefined' ||
    typeof MediaRecorder.isTypeSupported !== 'function'
  ) {
    return ''
  }
  for (const candidate of PREFERRED_MIME_TYPES) {
    if (MediaRecorder.isTypeSupported(candidate)) {
      return candidate
    }
  }
  return ''
}

function filenameForMimeType(mimeType: string): string {
  const normalized = mimeType.toLowerCase()
  if (normalized.includes('ogg')) return 'recording.ogg'
  if (normalized.includes('mp4') || normalized.includes('m4a')) {
    return 'recording.mp4'
  }
  if (normalized.includes('wav')) return 'recording.wav'
  return 'recording.webm'
}

export function mapMicrophoneError(err: unknown): string {
  const name =
    err && typeof err === 'object' && 'name' in err
      ? String((err as { name?: unknown }).name ?? '')
      : ''

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Permiso de micrófono denegado. Habilítalo para hablar con GÉNESIS.'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No se detectó ningún micrófono conectado.'
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'El micrófono está siendo utilizado por otra aplicación.'
  }
  return 'No se pudo acceder al micrófono.'
}

export async function transcribeAudioBlob(
  blob: Blob,
  filename: string,
  signal?: AbortSignal,
): Promise<string> {
  const formData = new FormData()
  formData.append('file', blob, filename)
  formData.append('language', 'es')

  let response: Response
  try {
    response = await fetch(`${env.apiUrl}/api/voice/transcribe`, {
      method: 'POST',
      body: formData,
      signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err
    }
    throw new Error('No se pudo conectar con el servidor para transcribir tu voz.')
  }

  if (!response.ok) {
    if (response.status === 413) {
      throw new Error('El audio grabado supera el límite permitido de 10 MB.')
    }
    if (response.status === 503) {
      throw new Error('El servicio de transcripción de voz no está disponible.')
    }
    throw new Error('No se pudo transcribir el audio. Intenta hablar de nuevo.')
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new Error('Respuesta inválida del servidor de transcripción.')
  }

  if (
    payload &&
    typeof payload === 'object' &&
    'text' in payload &&
    typeof (payload as { text?: unknown }).text === 'string'
  ) {
    return (payload as { text: string }).text.trim()
  }

  return ''
}

export class VoiceRecorderController {
  private stream: MediaStream | null = null
  private audioContext: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private recorder: MediaRecorder | null = null
  private chunks: Blob[] = []
  private rafId: number | null = null
  private maxDurationTimer: ReturnType<typeof setTimeout> | null = null

  private activeSessionId = 0
  private commitOnStop = false
  private cancelReason: 'manual' | 'no_speech' = 'manual'
  private isRecordingActive = false

  async start(callbacks: VoiceRecorderCallbacks): Promise<void> {
    if (!isNativeVoiceCaptureSupported()) {
      callbacks.onError('Tu navegador no soporta captura de audio.')
      return
    }

    this.dispose()
    const sessionId = ++this.activeSessionId

    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (err) {
      if (sessionId === this.activeSessionId) {
        callbacks.onError(mapMicrophoneError(err))
      }
      return
    }

    // Si fue cancelado mientras se solicitaba permiso, liberar tracks de inmediato
    if (sessionId !== this.activeSessionId) {
      stream.getTracks().forEach((track) => track.stop())
      return
    }

    this.stream = stream
    this.chunks = []
    this.commitOnStop = false
    this.cancelReason = 'manual'

    const preferredMime = selectPreferredAudioMimeType()
    let recorder: MediaRecorder
    try {
      recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream)
    } catch {
      this.cleanupResources()
      callbacks.onError('No se pudo iniciar la grabación de audio.')
      return
    }

    this.recorder = recorder
    this.isRecordingActive = true

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) {
        this.chunks.push(event.data)
      }
    }

    recorder.onerror = () => {
      if (sessionId !== this.activeSessionId) return
      this.isRecordingActive = false
      this.cleanupResources()
      callbacks.onError('Ocurrió un error durante la grabación de audio.')
    }

    recorder.onstop = () => {
      const shouldCommit = this.commitOnStop
      const reason = this.cancelReason
      const recordedChunks = this.chunks
      const resolvedMime =
        recorder.mimeType || preferredMime || 'audio/webm'

      this.isRecordingActive = false
      this.chunks = []
      this.cleanupResources()

      if (sessionId !== this.activeSessionId) return

      if (shouldCommit && recordedChunks.length > 0) {
        const blob = new Blob(recordedChunks, { type: resolvedMime })
        if (blob.size > 0) {
          callbacks.onRecordingComplete(blob, filenameForMimeType(resolvedMime))
          return
        }
      }

      callbacks.onRecordingCanceled(reason)
    }

    this.setupVadMonitor(
      stream,
      sessionId,
      callbacks.silenceStopMs ?? VAD_SILENCE_STOP_MS,
      callbacks.onSpeechDetected,
    )

    this.maxDurationTimer = setTimeout(() => {
      if (sessionId === this.activeSessionId && this.isRecordingActive) {
        this.stop({ commit: true })
      }
    }, MAX_RECORDING_MS)

    try {
      recorder.start(250)
    } catch {
      this.isRecordingActive = false
      this.cleanupResources()
      callbacks.onError('No se pudo iniciar la grabación de audio.')
    }
  }

  stop(
    options: { commit: boolean; reason?: 'manual' | 'no_speech' } = {
      commit: true,
    },
  ): void {
    this.stopMonitoring()
    this.commitOnStop = options.commit
    this.cancelReason = options.reason ?? 'manual'

    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop()
        return
      } catch {
        // Fallback cleanup below if stop() throws
      }
    }

    this.isRecordingActive = false
    this.cleanupResources()
  }

  cancel(): void {
    this.stop({ commit: false, reason: 'manual' })
  }

  dispose(): void {
    this.activeSessionId += 1
    this.cancel()
  }

  private setupVadMonitor(
    stream: MediaStream,
    sessionId: number,
    silenceStopMs: number,
    onSpeechDetected?: () => void,
  ): void {
    const AudioCtx =
      typeof window !== 'undefined'
        ? window.AudioContext ??
          (window as WindowWithWebkitAudioContext).webkitAudioContext
        : undefined

    if (!AudioCtx) return

    try {
      const audioContext = new AudioCtx()
      const source = audioContext.createMediaStreamSource(stream)
      const analyser = audioContext.createAnalyser()
      analyser.fftSize = 2048
      source.connect(analyser)

      this.audioContext = audioContext
      this.analyser = analyser

      const sampleBuffer = new Uint8Array(analyser.fftSize)
      const startedAt = performance.now()
      let hasDetectedSpeech = false
      let lastSpeechAt = startedAt

      const tick = () => {
        if (
          sessionId !== this.activeSessionId ||
          !this.isRecordingActive ||
          !this.analyser
        ) {
          return
        }

        this.analyser.getByteTimeDomainData(sampleBuffer)

        let sumSquares = 0
        for (let i = 0; i < sampleBuffer.length; i++) {
          const normalized = (sampleBuffer[i] - 128) / 128
          sumSquares += normalized * normalized
        }
        const rms = Math.sqrt(sumSquares / sampleBuffer.length)
        const now = performance.now()

        if (rms >= VAD_RMS_THRESHOLD) {
          if (!hasDetectedSpeech) {
            hasDetectedSpeech = true
            onSpeechDetected?.()
          }
          lastSpeechAt = now
        } else if (
          hasDetectedSpeech &&
          now - lastSpeechAt >= silenceStopMs
        ) {
          this.stop({ commit: true })
          return
        } else if (
          !hasDetectedSpeech &&
          now - startedAt >= VAD_NO_SPEECH_TIMEOUT_MS
        ) {
          this.stop({ commit: false, reason: 'no_speech' })
          return
        }

        this.rafId = requestAnimationFrame(tick)
      }

      this.rafId = requestAnimationFrame(tick)
    } catch {
      // Si AudioContext falla, la grabación sigue funcionando con corte manual y límite de 30s
    }
  }

  private stopMonitoring(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
    if (this.maxDurationTimer !== null) {
      clearTimeout(this.maxDurationTimer)
      this.maxDurationTimer = null
    }
  }

  private cleanupResources(): void {
    this.stopMonitoring()
    this.analyser = null
    this.recorder = null

    if (this.audioContext) {
      const ctx = this.audioContext
      this.audioContext = null
      ctx.close().catch(() => {
        // Ignore already closed AudioContext
      })
    }

    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop())
      this.stream = null
    }
  }
}
