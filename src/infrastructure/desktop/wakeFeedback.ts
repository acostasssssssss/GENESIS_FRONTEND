interface WindowWithTauriInternals extends Window {
  __TAURI_INTERNALS__?: {
    invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>
  }
  webkitAudioContext?: typeof AudioContext
}

export function playWakeChime(variant: 'wake' | 'welcome' = 'wake'): void {
  if (typeof window === 'undefined') return
  const AudioCtx =
    window.AudioContext ??
    (window as WindowWithTauriInternals).webkitAudioContext
  if (!AudioCtx) return

  try {
    const ctx = new AudioCtx()
    const now = ctx.currentTime

    const notes =
      variant === 'welcome'
        ? [
            { freq: 523.25, start: 0, duration: 0.12, gain: 0.08 },
            { freq: 659.25, start: 0.09, duration: 0.13, gain: 0.085 },
            { freq: 783.99, start: 0.18, duration: 0.18, gain: 0.09 },
          ]
        : [
            { freq: 587.33, start: 0, duration: 0.11, gain: 0.08 },
            { freq: 880.0, start: 0.08, duration: 0.15, gain: 0.085 },
          ]

    for (const note of notes) {
      const osc = ctx.createOscillator()
      const gainNode = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(note.freq, now + note.start)

      gainNode.gain.setValueAtTime(0.0001, now + note.start)
      gainNode.gain.exponentialRampToValueAtTime(
        note.gain,
        now + note.start + 0.02,
      )
      gainNode.gain.exponentialRampToValueAtTime(
        0.0001,
        now + note.start + note.duration,
      )

      osc.connect(gainNode)
      gainNode.connect(ctx.destination)
      osc.start(now + note.start)
      osc.stop(now + note.start + note.duration + 0.02)
    }

    setTimeout(() => {
      ctx.close().catch(() => {
        // Ignore already closed AudioContext
      })
    }, 550)
  } catch {
    // Audio feedback is non-critical
  }
}

export async function bringAppWindowToFront(): Promise<void> {
  if (typeof window === 'undefined') return
  const tauriInternals = (window as WindowWithTauriInternals)
    .__TAURI_INTERNALS__
  if (!tauriInternals || typeof tauriInternals.invoke !== 'function') {
    return
  }

  const invoke = tauriInternals.invoke
  const target = { label: 'main' }

  try {
    await invoke('plugin:window|unminimize', target)
  } catch {
    // Ignore if window is not minimized
  }
  try {
    await invoke('plugin:window|show', target)
  } catch {
    // Ignore show errors
  }
  try {
    await invoke('plugin:window|set_focus', target)
  } catch {
    // Ignore focus errors
  }
}
