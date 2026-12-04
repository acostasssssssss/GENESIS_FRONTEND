import type { AgentStatus } from '../../domain/entities/agent'

export interface HoloStateTheme {
  primary: string
  secondary: string
  primaryRgb: [number, number, number]
  secondaryRgb: [number, number, number]
  glow: string
  border: string
  softBg: string
}

export const HOLO_STATE_THEMES: Record<AgentStatus, HoloStateTheme> = {
  idle: {
    primary: '#00a8ff',
    secondary: '#22d3ee',
    primaryRgb: [0, 168, 255],
    secondaryRgb: [34, 211, 238],
    glow: 'rgba(0, 168, 255, 0.55)',
    border: 'rgba(34, 211, 238, 0.42)',
    softBg: 'rgba(0, 168, 255, 0.14)',
  },
  listening: {
    primary: '#00f5d4',
    secondary: '#2dd4bf',
    primaryRgb: [0, 245, 212],
    secondaryRgb: [45, 212, 191],
    glow: 'rgba(0, 245, 212, 0.6)',
    border: 'rgba(45, 212, 191, 0.5)',
    softBg: 'rgba(0, 245, 212, 0.16)',
  },
  thinking: {
    primary: '#a855f7',
    secondary: '#c084fc',
    primaryRgb: [168, 85, 247],
    secondaryRgb: [192, 132, 252],
    glow: 'rgba(168, 85, 247, 0.65)',
    border: 'rgba(192, 132, 252, 0.52)',
    softBg: 'rgba(168, 85, 247, 0.16)',
  },
  running_skill: {
    primary: '#f59e0b',
    secondary: '#fbbf24',
    primaryRgb: [245, 158, 11],
    secondaryRgb: [251, 191, 36],
    glow: 'rgba(245, 158, 11, 0.65)',
    border: 'rgba(251, 191, 36, 0.52)',
    softBg: 'rgba(245, 158, 11, 0.16)',
  },
  speaking: {
    primary: '#10b981',
    secondary: '#34d399',
    primaryRgb: [16, 185, 129],
    secondaryRgb: [52, 211, 153],
    glow: 'rgba(16, 185, 129, 0.65)',
    border: 'rgba(52, 211, 153, 0.52)',
    softBg: 'rgba(16, 185, 129, 0.16)',
  },
  error: {
    primary: '#ff2a5f',
    secondary: '#fb7185',
    primaryRgb: [255, 42, 95],
    secondaryRgb: [251, 113, 133],
    glow: 'rgba(255, 42, 95, 0.7)',
    border: 'rgba(251, 113, 133, 0.55)',
    softBg: 'rgba(255, 42, 95, 0.18)',
  },
}
