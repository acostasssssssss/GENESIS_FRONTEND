import type { AgentStatus } from '../../domain/entities/agent'

export interface HoloStateTheme {
  primary: string
  secondary: string
  accent: string
  primaryRgb: [number, number, number]
  secondaryRgb: [number, number, number]
  accentRgb: [number, number, number]
  glow: string
  border: string
  softBg: string
}

export type HoloTheme = HoloStateTheme

interface HoloPaletteColor {
  name: string
  hex: string
  rgb: [number, number, number]
}

export const AUTONOMOUS_HOLO_PALETTE: readonly HoloPaletteColor[] = [
  { name: 'azul', hex: '#00a8ff', rgb: [0, 168, 255] },
  { name: 'verde_arrecife', hex: '#00f5d4', rgb: [0, 245, 212] },
  { name: 'rojo', hex: '#ff2a5f', rgb: [255, 42, 95] },
  { name: 'purpura', hex: '#a855f7', rgb: [168, 85, 247] },
  { name: 'amarillo', hex: '#facc15', rgb: [250, 204, 21] },
] as const

function pickRandomItem<T>(items: readonly T[]): T {
  const index = Math.floor(Math.random() * items.length)
  return items[index]
}

export function pickAutonomousHoloTheme(
  previousPrimaryHex?: string,
): HoloTheme {
  const normalizedPrev = previousPrimaryHex?.trim().toLowerCase()

  const primaryPool = AUTONOMOUS_HOLO_PALETTE.filter(
    (c) => c.hex.toLowerCase() !== normalizedPrev,
  )
  const primary = pickRandomItem(
    primaryPool.length > 0 ? primaryPool : AUTONOMOUS_HOLO_PALETTE,
  )

  const secondaryPool = AUTONOMOUS_HOLO_PALETTE.filter(
    (c) => c.hex !== primary.hex,
  )
  const secondary = pickRandomItem(secondaryPool)

  const accentPool = secondaryPool.filter((c) => c.hex !== secondary.hex)
  const accent = pickRandomItem(accentPool)

  const [pr, pg, pb] = primary.rgb
  const [sr, sg, sb] = secondary.rgb

  return {
    primary: primary.hex,
    secondary: secondary.hex,
    accent: accent.hex,
    primaryRgb: [...primary.rgb] as [number, number, number],
    secondaryRgb: [...secondary.rgb] as [number, number, number],
    accentRgb: [...accent.rgb] as [number, number, number],
    glow: `rgba(${pr}, ${pg}, ${pb}, 0.58)`,
    border: `rgba(${sr}, ${sg}, ${sb}, 0.48)`,
    softBg: `rgba(${pr}, ${pg}, ${pb}, 0.15)`,
  }
}

export const HOLO_STATE_THEMES: Record<AgentStatus, HoloStateTheme> = {
  idle: {
    primary: '#00a8ff',
    secondary: '#22d3ee',
    accent: '#818cf8',
    primaryRgb: [0, 168, 255],
    secondaryRgb: [34, 211, 238],
    accentRgb: [129, 140, 248],
    glow: 'rgba(0, 168, 255, 0.55)',
    border: 'rgba(34, 211, 238, 0.42)',
    softBg: 'rgba(0, 168, 255, 0.14)',
  },
  listening: {
    primary: '#00f5d4',
    secondary: '#2dd4bf',
    accent: '#38bdf8',
    primaryRgb: [0, 245, 212],
    secondaryRgb: [45, 212, 191],
    accentRgb: [56, 189, 248],
    glow: 'rgba(0, 245, 212, 0.6)',
    border: 'rgba(45, 212, 191, 0.5)',
    softBg: 'rgba(0, 245, 212, 0.16)',
  },
  thinking: {
    primary: '#a855f7',
    secondary: '#e879f9',
    accent: '#38bdf8',
    primaryRgb: [168, 85, 247],
    secondaryRgb: [232, 121, 249],
    accentRgb: [56, 189, 248],
    glow: 'rgba(168, 85, 247, 0.65)',
    border: 'rgba(192, 132, 252, 0.52)',
    softBg: 'rgba(168, 85, 247, 0.16)',
  },
  running_skill: {
    primary: '#f59e0b',
    secondary: '#fbbf24',
    accent: '#fb923c',
    primaryRgb: [245, 158, 11],
    secondaryRgb: [251, 191, 36],
    accentRgb: [251, 146, 60],
    glow: 'rgba(245, 158, 11, 0.65)',
    border: 'rgba(251, 191, 36, 0.52)',
    softBg: 'rgba(245, 158, 11, 0.16)',
  },
  speaking: {
    primary: '#10b981',
    secondary: '#34d399',
    accent: '#22d3ee',
    primaryRgb: [16, 185, 129],
    secondaryRgb: [52, 211, 153],
    accentRgb: [34, 211, 238],
    glow: 'rgba(16, 185, 129, 0.65)',
    border: 'rgba(52, 211, 153, 0.52)',
    softBg: 'rgba(16, 185, 129, 0.16)',
  },
  error: {
    primary: '#ff2a5f',
    secondary: '#ff4d79',
    accent: '#ff1e56',
    primaryRgb: [255, 42, 95],
    secondaryRgb: [255, 77, 121],
    accentRgb: [255, 30, 86],
    glow: 'rgba(255, 42, 95, 0.7)',
    border: 'rgba(255, 77, 121, 0.55)',
    softBg: 'rgba(255, 42, 95, 0.18)',
  },
}
