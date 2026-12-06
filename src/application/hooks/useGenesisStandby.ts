import { useEffect, useRef, useState } from 'react'
import { env } from '../../infrastructure/config/env'
import { ClapDetector } from './clapDetector'

const TARGET_SAMPLE_RATE = 16000
const RESUME_ANTI_ECHO_MS = 500
const WS_RECONNECT_DELAY_MS = 3000
const MIN_PCM_BATCH_SAMPLES = 2048 // ~128 ms @ 16 kHz
const PCM_GAIN_BOOST = 1.4

interface WindowWithWebkitAudioContext extends Window {
  webkitAudioContext?: typeof AudioContext
}

export interface UseGenesisStandbyOptions {
  enabled: boolean
  isBusy: boolean
  onWakeWordDetected: () => void
  onDoubleClapDetected: () => void
}

export interface UseGenesisStandbyResult {
  isStandbyActive: boolean
  wakeWordAvailable: boolean | null
  standbyError: string | null
}

function resolveWakeWsUrl(): string {
  const wsBase = env.wsUrl.trim()
  if (wsBase.endsWith('/ws/chat')) {
    return `${wsBase.slice(0, -'/ws/chat'.length)}/ws/wake`
  }
  const httpBase = env.apiUrl.replace(/\/+$/, '')
  return `${httpBase.replace(/^http/i, 'ws')}/ws/wake`
}

function downsampleToInt16(
  input: Float32Array,
  inputSampleRate: number,
  targetSampleRate: number,
): Int16Array {
  if (inputSampleRate <= targetSampleRate) {
    const out = new Int16Array(input.length)
    for (let i = 0; i < input.length; i++) {
      const boosted = Math.max(-1, Math.min(1, input[i] * PCM_GAIN_BOOST))
      out[i] = boosted < 0 ? Math.round(boosted * 0x8000) : Math.round(boosted * 0x7fff)
    }
    return out
  }

  // Promedio por ventana (boxcar averaging) para evitar aliasing en Vosk
  const ratio = inputSampleRate / targetSampleRate
  const newLength = Math.floor(input.length / ratio)
  const out = new Int16Array(newLength)
  let offsetResult = 0
  let offsetBuffer = 0

  while (offsetResult < newLength) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio)
    let accum = 0
    let count = 0
    for (
      let i = offsetBuffer;
      i < nextOffsetBuffer && i < input.length;
      i++
    ) {
      accum += input[i]
      count += 1
    }
    const avgSample = count > 0 ? accum / count : 0
    const boosted = Math.max(-1, Math.min(1, avgSample * PCM_GAIN_BOOST))
    out[offsetResult] =
      boosted < 0 ? Math.round(boosted * 0x8000) : Math.round(boosted * 0x7fff)
    offsetResult += 1
    offsetBuffer = nextOffsetBuffer
  }

  return out
}

function encodeLittleEndianInt16(samples: number[]): ArrayBuffer {
  const buffer = new ArrayBuffer(samples.length * 2)
  const view = new DataView(buffer)
  for (let i = 0; i < samples.length; i++) {
    view.setInt16(i * 2, samples[i], true)
  }
  return buffer
}

export function useGenesisStandby({
  enabled,
  isBusy,
  onWakeWordDetected,
  onDoubleClapDetected,
}: UseGenesisStandbyOptions): UseGenesisStandbyResult {
  const [isStandbyActive, setIsStandbyActive] = useState(false)
  const [wakeWordAvailable, setWakeWordAvailable] = useState<boolean | null>(
    null,
  )
  const [standbyError, setStandbyError] = useState<string | null>(null)

  const onWakeRef = useRef(onWakeWordDetected)
  onWakeRef.current = onWakeWordDetected

  const onClapRef = useRef(onDoubleClapDetected)
  onClapRef.current = onDoubleClapDetected

  useEffect(() => {
    if (!enabled || isBusy) {
      setIsStandbyActive(false)
      if (!enabled) {
        setStandbyError(null)
      }
      return
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setStandbyError('El navegador no soporta captura de audio para Standby.')
      return
    }

    let cancelled = false
    let stream: MediaStream | null = null
    let audioContext: AudioContext | null = null
    let processor: ScriptProcessorNode | null = null
    let sinkGain: GainNode | null = null
    let ws: WebSocket | null = null
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null
    let wsReadyForAudio = false
    let backendDisabledWake = false
    const clapDetector = new ClapDetector()
    let pcmBuffer: number[] = []

    const teardown = () => {
      cancelled = true
      wsReadyForAudio = false
      if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer)
        reconnectTimer = null
      }
      clapDetector.stop()
      if (processor) {
        processor.onaudioprocess = null
        try {
          processor.disconnect()
        } catch {
          // Ignore disconnect errors
        }
        processor = null
      }
      if (sinkGain) {
        try {
          sinkGain.disconnect()
        } catch {
          // Ignore disconnect errors
        }
        sinkGain = null
      }
      if (ws) {
        ws.onopen = null
        ws.onmessage = null
        ws.onerror = null
        ws.onclose = null
        try {
          if (
            ws.readyState === WebSocket.OPEN ||
            ws.readyState === WebSocket.CONNECTING
          ) {
            ws.close()
          }
        } catch {
          // Ignore close errors
        }
        ws = null
      }
      if (audioContext) {
        const ctx = audioContext
        audioContext = null
        ctx.close().catch(() => {
          // Ignore already closed AudioContext
        })
      }
      if (stream) {
        stream.getTracks().forEach((track) => track.stop())
        stream = null
      }
      pcmBuffer = []
      setIsStandbyActive(false)
    }

    const connectWakeSocket = () => {
      if (cancelled || backendDisabledWake) return
      const socket = new WebSocket(resolveWakeWsUrl())
      socket.binaryType = 'arraybuffer'
      ws = socket

      socket.onmessage = (event: MessageEvent) => {
        if (cancelled || typeof event.data !== 'string') return
        try {
          const payload = JSON.parse(event.data) as {
            type?: string
            available?: boolean
          }
          if (payload.type === 'ready') {
            const avail = Boolean(payload.available)
            console.debug('[GENESIS][WakeWS] ready:', payload)
            setWakeWordAvailable(avail)
            wsReadyForAudio = avail
            if (!avail) {
              backendDisabledWake = true
              socket.close()
            }
          } else if (payload.type === 'wake_detected') {
            console.debug('[GENESIS][WakeWS] wake_detected:', payload)
            teardown()
            onWakeRef.current()
          }
        } catch {
          // Ignore malformed wake event
        }
      }

      socket.onclose = () => {
        wsReadyForAudio = false
        if (ws === socket) {
          ws = null
        }
        if (!cancelled && !backendDisabledWake) {
          reconnectTimer = setTimeout(() => {
            reconnectTimer = null
            connectWakeSocket()
          }, WS_RECONNECT_DELAY_MS)
        }
      }

      socket.onerror = () => {
        wsReadyForAudio = false
      }
    }

    const startTimer = setTimeout(() => {
      if (cancelled) return

      navigator.mediaDevices
        .getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        })
        .then((capturedStream) => {
          if (cancelled) {
            capturedStream.getTracks().forEach((t) => t.stop())
            return
          }

          stream = capturedStream
          const AudioCtx =
            window.AudioContext ??
            (window as WindowWithWebkitAudioContext).webkitAudioContext
          if (!AudioCtx) {
            teardown()
            setStandbyError('Web Audio API no disponible.')
            return
          }

          const ctx = new AudioCtx()
          audioContext = ctx
          const source = ctx.createMediaStreamSource(capturedStream)

          // 1. Detector local de doble aplauso
          clapDetector.start(ctx, source, () => {
            if (cancelled) return
            teardown()
            onClapRef.current()
          })

          // 2. Downsampler PCM 16kHz Int16 hacia /ws/wake
          const proc = ctx.createScriptProcessor(4096, 1, 1)
          const silentGain = ctx.createGain()
          silentGain.gain.value = 0
          processor = proc
          sinkGain = silentGain

          proc.onaudioprocess = (audioEvent: AudioProcessingEvent) => {
            if (cancelled || !wsReadyForAudio || !ws || ws.readyState !== WebSocket.OPEN) {
              return
            }
            const input = audioEvent.inputBuffer.getChannelData(0)
            const int16 = downsampleToInt16(
              input,
              ctx.sampleRate,
              TARGET_SAMPLE_RATE,
            )
            for (let i = 0; i < int16.length; i++) {
              pcmBuffer.push(int16[i])
            }
            if (pcmBuffer.length >= MIN_PCM_BATCH_SAMPLES) {
              const payloadBuffer = encodeLittleEndianInt16(pcmBuffer)
              pcmBuffer = []
              try {
                ws.send(payloadBuffer)
              } catch {
                // Ignore transient send errors
              }
            }
          }

          source.connect(proc)
          proc.connect(silentGain)
          silentGain.connect(ctx.destination)

          setStandbyError(null)
          setIsStandbyActive(true)
          connectWakeSocket()
        })
        .catch(() => {
          if (!cancelled) {
            setStandbyError('No se pudo activar el micrófono en modo Standby.')
            teardown()
          }
        })
    }, RESUME_ANTI_ECHO_MS)

    return () => {
      clearTimeout(startTimer)
      teardown()
    }
  }, [enabled, isBusy])

  return {
    isStandbyActive,
    wakeWordAvailable,
    standbyError,
  }
}
