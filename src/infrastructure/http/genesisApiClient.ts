import axios from 'axios'
import type { ChatMessage, SystemHealth } from '../../domain/entities/agent'
import { env } from '../config/env'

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
