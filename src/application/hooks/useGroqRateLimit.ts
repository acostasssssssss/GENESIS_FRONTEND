import { useEffect, useMemo, useState } from 'react'
import type { LlmRateLimitInfo } from '../../domain/entities/agent'

export type GroqRateLimitStatus = 'idle' | 'ok' | 'warn' | 'critical'

export interface GroqRateLimitState {
  raw: LlmRateLimitInfo | null
  hasData: boolean
  provider: string
  model: string
  shortModel: string
  limitTokens: number | null
  remainingTokens: number | null
  percent: number | null
  secondsLeft: number
  isRecharged: boolean
  status: GroqRateLimitStatus
}

function toShortModelName(model: string): string {
  const cleaned = (model || '').trim()
  if (!cleaned) return 'groq'
  const parts = cleaned.split('/')
  return parts[parts.length - 1] || cleaned
}

function computeSecondsLeft(
  info: LlmRateLimitInfo | null,
  nowMs: number,
): number {
  if (!info || info.reset_tokens_seconds == null) return 0
  const resetSec = Number(info.reset_tokens_seconds)
  if (!Number.isFinite(resetSec) || resetSec <= 0) return 0

  const capturedMs = Date.parse(info.captured_at)
  if (!Number.isFinite(capturedMs)) {
    return Math.max(0, Math.ceil(resetSec))
  }
  const elapsedSec = Math.max(0, (nowMs - capturedMs) / 1000)
  return Math.max(0, Math.ceil(resetSec - elapsedSec))
}

export function useGroqRateLimit(
  info: LlmRateLimitInfo | null,
): GroqRateLimitState {
  const [nowMs, setNowMs] = useState<number>(() => Date.now())

  useEffect(() => {
    if (!info) return
    const initialNow = Date.now()
    setNowMs(initialNow)

    const initialLeft = computeSecondsLeft(info, initialNow)
    if (initialLeft <= 0) return

    const intervalId = setInterval(() => {
      const tickNow = Date.now()
      setNowMs(tickNow)
      if (computeSecondsLeft(info, tickNow) <= 0) {
        clearInterval(intervalId)
      }
    }, 1000)

    return () => clearInterval(intervalId)
  }, [info])

  return useMemo<GroqRateLimitState>(() => {
    if (!info) {
      return {
        raw: null,
        hasData: false,
        provider: 'groq',
        model: '',
        shortModel: '',
        limitTokens: null,
        remainingTokens: null,
        percent: null,
        secondsLeft: 0,
        isRecharged: false,
        status: 'idle',
      }
    }

    const limitTokens =
      typeof info.limit_tokens === 'number' && info.limit_tokens > 0
        ? info.limit_tokens
        : null
    const rawRemaining =
      typeof info.remaining_tokens === 'number' && info.remaining_tokens >= 0
        ? info.remaining_tokens
        : null

    const secondsLeft = computeSecondsLeft(info, nowMs)
    const isRecharged = secondsLeft === 0

    const effectiveRemaining =
      isRecharged && limitTokens !== null ? limitTokens : rawRemaining

    let percent: number | null = null
    if (isRecharged && limitTokens !== null) {
      percent = 100
    } else if (limitTokens !== null && rawRemaining !== null) {
      percent = Math.max(
        0,
        Math.min(100, Math.round((rawRemaining / limitTokens) * 100)),
      )
    }

    let status: GroqRateLimitStatus = 'ok'
    if (isRecharged) {
      status = 'ok'
    } else if (percent !== null) {
      if (percent < 20) status = 'critical'
      else if (percent <= 45) status = 'warn'
      else status = 'ok'
    }

    return {
      raw: info,
      hasData: true,
      provider: info.provider || 'groq',
      model: info.model || '',
      shortModel: toShortModelName(info.model),
      limitTokens,
      remainingTokens: effectiveRemaining,
      percent,
      secondsLeft,
      isRecharged,
      status,
    }
  }, [info, nowMs])
}
