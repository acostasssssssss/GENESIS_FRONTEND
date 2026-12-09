let sharedHudAudioCtx: AudioContext | null = null

function getHudAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  if (!Ctor) return null
  if (!sharedHudAudioCtx || sharedHudAudioCtx.state === 'closed') {
    sharedHudAudioCtx = new Ctor()
  }
  return sharedHudAudioCtx
}

/**
 * Emite un pulso/deslizamiento electrónico muy sutil (~55ms, ganancia <= 0.04)
 * al encajar una nueva estación del carrusel orbital.
 */
export function playOrbitalSnapSound(isMuted: boolean): void {
  if (isMuted) return
  if (typeof document !== 'undefined' && document.hidden) return

  try {
    const ctx = getHudAudioContext()
    if (!ctx) return
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Ignorar silenciosamente políticas de autoplay
      })
      return
    }

    const now = ctx.currentTime
    const duration = 0.055

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = 'sine'
    osc.frequency.setValueAtTime(480, now)
    osc.frequency.exponentialRampToValueAtTime(760, now + duration)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.032, now + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.start(now)
    osc.stop(now + duration + 0.005)
    osc.onended = () => {
      try {
        osc.disconnect()
        gain.disconnect()
      } catch {
        // Ignore cleanup errors
      }
    }
  } catch {
    // Nunca lanzar errores de audio a consola
  }
}
