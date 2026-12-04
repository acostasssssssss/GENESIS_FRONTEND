export interface VoiceOption {
  id: string
  label: string
  locale: string
  gender: string
}

export interface VoicesCatalog {
  defaultVoice: string
  voices: VoiceOption[]
}
