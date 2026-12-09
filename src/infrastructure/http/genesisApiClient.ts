import axios from 'axios'
import type { ChatMessage, SystemHealth } from '../../domain/entities/agent'
import type {
  MemoryFact,
  MemoryFactInput,
  MemoryList,
} from '../../domain/entities/memory'
import type { VoiceOption, VoicesCatalog } from '../../domain/entities/voice'
import { env } from '../config/env'

interface BackendVoicesListResponse {
  default_voice: string
  voices: VoiceOption[]
}

interface BackendMemoryFactResponse {
  id: number
  category: string
  key: string
  content: string
  importance: number
  is_active: boolean
  is_pinned?: boolean
  created_at: string
  updated_at?: string | null
}

interface BackendMemoryListResponse {
  total: number
  facts: BackendMemoryFactResponse[]
}

function mapMemoryFact(item: BackendMemoryFactResponse): MemoryFact {
  return {
    id: item.id,
    category: item.category,
    key: item.key,
    content: item.content,
    is_pinned: Boolean(item.is_pinned),
    createdAt: item.created_at,
    updatedAt: item.updated_at ?? undefined,
    updated_at: item.updated_at ?? null,
  }
}

interface BackendMessageItem {
  id: number
  role: 'user' | 'assistant' | 'system'
  content: string
  model?: string | null
  created_at: string
}

interface BackendSessionHistoryResponse {
  session_id: string
  channel: string
  messages: BackendMessageItem[]
}

export class GenesisApiError extends Error {
  readonly statusCode: number | null

  constructor(message: string, statusCode: number | null = null) {
    super(message)
    this.name = 'GenesisApiError'
    this.statusCode = statusCode
  }
}

const httpClient = axios.create({
  baseURL: env.apiUrl,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

export function isRequestCanceled(error: unknown): boolean {
  if (axios.isCancel(error)) return true
  if (error instanceof Error) {
    return error.name === 'CanceledError' || error.name === 'AbortError'
  }
  return false
}

function normalizeAxiosError(error: unknown, fallbackMessage: string): GenesisApiError {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? null
    const detail =
      typeof error.response?.data?.detail === 'string'
        ? error.response.data.detail
        : error.message || fallbackMessage
    return new GenesisApiError(detail, status)
  }
  if (error instanceof Error) {
    return new GenesisApiError(error.message || fallbackMessage, null)
  }
  return new GenesisApiError(fallbackMessage, null)
}

export async function checkHealth(): Promise<SystemHealth> {
  try {
    const response = await httpClient.get<SystemHealth>('/health')
    return response.data
  } catch (error) {
    throw normalizeAxiosError(error, 'No se pudo verificar el estado de GÉNESIS.')
  }
}

export async function getSessionHistory(sessionId: string): Promise<ChatMessage[]> {
  try {
    const response = await httpClient.get<BackendSessionHistoryResponse>(
      `/chat/sessions/${encodeURIComponent(sessionId)}/history`,
    )
    return response.data.messages.map((item) => ({
      id: String(item.id),
      role: item.role,
      content: item.content,
      model: item.model ?? null,
      timestamp: item.created_at,
    }))
  } catch (error) {
    throw normalizeAxiosError(
      error,
      'No se pudo cargar el historial de la sesión.',
    )
  }
}

export async function getVoices(): Promise<VoicesCatalog> {
  try {
    const response = await httpClient.get<BackendVoicesListResponse>('/voice/voices')
    return {
      defaultVoice: response.data.default_voice,
      voices: response.data.voices,
    }
  } catch (error) {
    throw normalizeAxiosError(
      error,
      'No se pudo cargar el catálogo de voces neuronales.',
    )
  }
}

const SPEECH_DEDUP_WINDOW_MS = 3200
const inFlightSpeechRequests = new Map<string, Promise<Blob>>()
const recentSpeechBlobs = new Map<string, { blob: Blob; timestamp: number }>()

function buildSpeechRequestKey(text: string, voice?: string): string {
  return `${(voice || 'default').trim()}::${text.trim().replace(/\s+/g, ' ')}`
}

export async function synthesizeSpeech(
  text: string,
  voice?: string,
  signal?: AbortSignal,
): Promise<Blob> {
  const dedupKey = buildSpeechRequestKey(text, voice)
  const now = Date.now()

  // Limpiar caché reciente expirada
  for (const [key, entry] of recentSpeechBlobs.entries()) {
    if (now - entry.timestamp > SPEECH_DEDUP_WINDOW_MS) {
      recentSpeechBlobs.delete(key)
    }
  }

  const cached = recentSpeechBlobs.get(dedupKey)
  if (cached && now - cached.timestamp <= SPEECH_DEDUP_WINDOW_MS) {
    console.debug('[GENESIS TTS] Reutilizando audio reciente (dedup HTTP /voice/speak)', {
      preview: text.slice(0, 48),
    })
    return cached.blob
  }

  const existingInFlight = inFlightSpeechRequests.get(dedupKey)
  if (existingInFlight) {
    console.debug('[GENESIS TTS] Bloqueado disparo duplicado en vuelo de /voice/speak', {
      preview: text.slice(0, 48),
    })
    return existingInFlight
  }

  const requestPromise = (async () => {
    try {
      const response = await httpClient.post<Blob>(
        '/voice/speak',
        { text, voice },
        {
          responseType: 'blob',
          timeout: 25000,
          signal,
        },
      )
      recentSpeechBlobs.set(dedupKey, {
        blob: response.data,
        timestamp: Date.now(),
      })
      return response.data
    } catch (error) {
      if (isRequestCanceled(error)) {
        throw error
      }
      throw normalizeAxiosError(
        error,
        'No se pudo sintetizar el audio en el servidor.',
      )
    } finally {
      inFlightSpeechRequests.delete(dedupKey)
    }
  })()

  inFlightSpeechRequests.set(dedupKey, requestPromise)
  return requestPromise
}

export async function getMemoryFacts(category?: string): Promise<MemoryList> {
  try {
    const response = await httpClient.get<BackendMemoryListResponse>('/memory', {
      params: category ? { category } : undefined,
    })
    return {
      total: response.data.total,
      facts: response.data.facts.map(mapMemoryFact),
    }
  } catch (error) {
    throw normalizeAxiosError(
      error,
      'No se pudieron cargar los recuerdos guardados.',
    )
  }
}

export async function saveMemoryFact(
  input: MemoryFactInput,
): Promise<MemoryFact> {
  try {
    const payload: Record<string, unknown> = {
      category: input.category,
      key: input.key,
      content: input.content,
    }
    if (typeof input.is_pinned === 'boolean') {
      payload.is_pinned = input.is_pinned
    }
    const response = await httpClient.post<BackendMemoryFactResponse>(
      '/memory',
      payload,
    )
    return mapMemoryFact(response.data)
  } catch (error) {
    throw normalizeAxiosError(error, 'No se pudo guardar el recuerdo en memoria.')
  }
}

export async function setMemoryPinned(
  key: string,
  isPinned: boolean,
): Promise<MemoryFact> {
  try {
    const response = await httpClient.patch<BackendMemoryFactResponse>(
      `/memory/${encodeURIComponent(key)}/pin`,
      { is_pinned: isPinned },
    )
    return mapMemoryFact(response.data)
  } catch (error) {
    throw normalizeAxiosError(
      error,
      'No se pudo actualizar el estado fijado del recuerdo.',
    )
  }
}

export async function deleteMemoryFact(factId: number | string): Promise<void> {
  try {
    await httpClient.delete(`/memory/${encodeURIComponent(String(factId))}`)
  } catch (error) {
    throw normalizeAxiosError(error, 'No se pudo eliminar el recuerdo.')
  }
}
