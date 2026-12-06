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
  name: 'azul' | 'verde_arrecife' | 'rojo' | 'purpura' | 'amarillo'
  hex: string
  rgb: [number, number, number]
}

const PALETTE_BY_NAME: Record<HoloPaletteColor['name'], HoloPaletteColor> = {
  azul: { name: 'azul', hex: '#00a8ff', rgb: [0, 168, 255] },
  verde_arrecife: {
    name: 'verde_arrecife',
    hex: '#00f5d4',
    rgb: [0, 245, 212],
  },
  rojo: { name: 'rojo', hex: '#ff2a5f', rgb: [255, 42, 95] },
  purpura: { name: 'purpura', hex: '#a855f7', rgb: [168, 85, 247] },
  amarillo: { name: 'amarillo', hex: '#facc15', rgb: [250, 204, 21] },
}

export const AUTONOMOUS_HOLO_PALETTE: readonly HoloPaletteColor[] = [
  PALETTE_BY_NAME.azul,
  PALETTE_BY_NAME.verde_arrecife,
  PALETTE_BY_NAME.rojo,
  PALETTE_BY_NAME.purpura,
  PALETTE_BY_NAME.amarillo,
] as const

interface HarmonicPresetSpec {
  primary: HoloPaletteColor['name']
  secondary: HoloPaletteColor['name']
  accent: HoloPaletteColor['name']
}

export const HARMONIC_HOLO_PRESETS: readonly HarmonicPresetSpec[] = [
  { primary: 'azul', secondary: 'verde_arrecife', accent: 'azul' },
  { primary: 'verde_arrecife', secondary: 'purpura', accent: 'azul' },
  { primary: 'purpura', secondary: 'azul', accent: 'purpura' },
  { primary: 'rojo', secondary: 'purpura', accent: 'rojo' },
  { primary: 'rojo', secondary: 'azul', accent: 'rojo' },
  { primary: 'amarillo', secondary: 'rojo', accent: 'amarillo' },
  { primary: 'amarillo', secondary: 'purpura', accent: 'amarillo' },
] as const

function buildHoloThemeFromColors(
  primary: HoloPaletteColor,
  secondary: HoloPaletteColor,
  accent: HoloPaletteColor,
): HoloTheme {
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

function pickRandomItem<T>(items: readonly T[]): T {
  const index = Math.floor(Math.random() * items.length)
  return items[index]
}

export function pickAutonomousHoloTheme(
  previousPrimaryHex?: string,
): HoloTheme {
  const normalizedPrev = previousPrimaryHex?.trim().toLowerCase()

  const candidatePresets = HARMONIC_HOLO_PRESETS.filter(
    (preset) =>
      PALETTE_BY_NAME[preset.primary].hex.toLowerCase() !== normalizedPrev,
  )
  const chosen = pickRandomItem(
    candidatePresets.length > 0 ? candidatePresets : HARMONIC_HOLO_PRESETS,
  )

  return buildHoloThemeFromColors(
    PALETTE_BY_NAME[chosen.primary],
    PALETTE_BY_NAME[chosen.secondary],
    PALETTE_BY_NAME[chosen.accent],
  )
}

function scaleRgb(
  rgb: readonly [number, number, number],
  factor: number,
): [number, number, number] {
  return [
    Math.max(0, Math.min(255, Math.round(rgb[0] * factor))),
    Math.max(0, Math.min(255, Math.round(rgb[1] * factor))),
    Math.max(0, Math.min(255, Math.round(rgb[2] * factor))),
  ]
}

function rgbToHex(rgb: readonly [number, number, number]): string {
  return `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

export function toMonochromeHoloTheme(theme: HoloTheme): HoloTheme {
  // Moderar colores muy luminosos (ej. amarillo #facc15) para no quemar el bloom
  const isHighLuminance = theme.primary.toLowerCase() === '#facc15'
  const primaryScale = isHighLuminance ? 0.85 : 1.0

  const primaryRgb = scaleRgb(theme.primaryRgb, primaryScale)
  const secondaryRgb = scaleRgb(theme.primaryRgb, 0.45)
  const accentRgb = scaleRgb(theme.primaryRgb, 0.72)

  const [pr, pg, pb] = primaryRgb

  return {
    primary: rgbToHex(primaryRgb),
    secondary: rgbToHex(secondaryRgb),
    accent: rgbToHex(accentRgb),
    primaryRgb,
    secondaryRgb,
    accentRgb,
    glow: `rgba(${pr}, ${pg}, ${pb}, 0.52)`,
    border: `rgba(${pr}, ${pg}, ${pb}, 0.45)`,
    softBg: `rgba(${pr}, ${pg}, ${pb}, 0.14)`,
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
