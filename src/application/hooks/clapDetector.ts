export const CLAP_MIN_GAP_MS = 180
export const CLAP_MAX_GAP_MS = 650
export const CLAP_COOLDOWN_MS = 15000

const MIN_RMS_PEAK = 0.085
const NOISE_FLOOR_MULTIPLIER = 3.8
const PEAK_REFRACTORY_MS = 140
const MID_HIGH_MIN_HZ = 1000
const MID_HIGH_MAX_HZ = 4000
const LOW_RUMBLE_MAX_HZ = 400

export class ClapDetector {
  private analyser: AnalyserNode | null = null
  private rafId: number | null = null
  private running = false

  start(
    audioContext: AudioContext,
    source: MediaStreamAudioSourceNode,
    onDoubleClap: () => void,
  ): void {
    this.stop()

    const analyser = audioContext.createAnalyser()
    analyser.fftSize = 1024
    analyser.smoothingTimeConstant = 0.15
    source.connect(analyser)

    this.analyser = analyser
    this.running = true

    const timeData = new Uint8Array(analyser.fftSize)
    const freqData = new Uint8Array(analyser.frequencyBinCount)

    const nyquist = audioContext.sampleRate / 2
    const binHz = nyquist / analyser.frequencyBinCount
    const lowEndBin = Math.max(1, Math.floor(LOW_RUMBLE_MAX_HZ / binHz))
    const midHighStartBin = Math.max(lowEndBin + 1, Math.floor(MID_HIGH_MIN_HZ / binHz))
    const midHighEndBin = Math.min(
      analyser.frequencyBinCount - 1,
      Math.ceil(MID_HIGH_MAX_HZ / binHz),
    )

    let noiseFloor = 0.015
    let lastPeakAt = 0
    let firstClapAt = 0
    let cooldownUntil = 0

    const tick = () => {
      if (!this.running || !this.analyser) return

      this.analyser.getByteTimeDomainData(timeData)

      let sumSquares = 0
      for (let i = 0; i < timeData.length; i++) {
        const normalized = (timeData[i] - 128) / 128
        sumSquares += normalized * normalized
      }
      const rms = Math.sqrt(sumSquares / timeData.length)
      const now = performance.now()

      const threshold = Math.max(MIN_RMS_PEAK, noiseFloor * NOISE_FLOOR_MULTIPLIER)

      if (rms < threshold * 0.75) {
        // Actualizar ruido base ambiental lentamente cuando no hay picos
        noiseFloor = noiseFloor * 0.96 + rms * 0.04
        noiseFloor = Math.max(0.008, Math.min(0.22, noiseFloor))
      }

      if (
        now >= cooldownUntil &&
        rms >= threshold &&
        now - lastPeakAt >= PEAK_REFRACTORY_MS
      ) {
        this.analyser.getByteFrequencyData(freqData)

        let lowSum = 0
        for (let i = 1; i <= lowEndBin; i++) lowSum += freqData[i]
        const lowAvg = lowSum / lowEndBin

        let midHighSum = 0
        const midHighCount = Math.max(1, midHighEndBin - midHighStartBin + 1)
        for (let i = midHighStartBin; i <= midHighEndBin; i++) {
          midHighSum += freqData[i]
        }
        const midHighAvg = midHighSum / midHighCount

        // Un aplauso tiene energía clara en 1kHz-4kHz frente al retumbe grave (<400Hz)
        const isClapSpectrum = midHighAvg >= 32 && midHighAvg >= lowAvg * 0.75

        if (isClapSpectrum) {
          lastPeakAt = now
          const gap = now - firstClapAt
          if (firstClapAt > 0 && gap >= CLAP_MIN_GAP_MS && gap <= CLAP_MAX_GAP_MS) {
            firstClapAt = 0
            cooldownUntil = now + CLAP_COOLDOWN_MS
            onDoubleClap()
            return
          }
          firstClapAt = now
        }
      }

      if (firstClapAt > 0 && now - firstClapAt > CLAP_MAX_GAP_MS) {
        firstClapAt = 0
      }

      this.rafId = requestAnimationFrame(tick)
    }

    this.rafId = requestAnimationFrame(tick)
  }

  stop(): void {
    this.running = false
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
    if (this.analyser) {
      try {
        this.analyser.disconnect()
      } catch {
        // Ignore already disconnected node
      }
      this.analyser = null
    }
  }
}
