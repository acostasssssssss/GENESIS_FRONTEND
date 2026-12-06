import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  AgentServerEvent,
  AgentStatus,
  ChatMessage,
  ConnectionState,
  PendingConfirmation,
  SystemHealth,
  TelemetryEntry,
} from '../../domain/entities/agent'
import type { RealtimeClientPort } from '../../domain/ports/realtime'
import {
  GenesisApiError,
  checkHealth,
  getSessionHistory,
} from '../../infrastructure/http/genesisApiClient'
import { GenesisSocketClient } from '../../infrastructure/websocket/genesisSocketClient'

const SESSION_STORAGE_KEY = 'genesis_session_id'
const MAX_TELEMETRY_ENTRIES = 50

export interface UseGenesisAgentOptions {
  socketClient?: RealtimeClientPort
}

export interface UseGenesisAgentResult {
  connectionState: ConnectionState
  agentStatus: AgentStatus
  activeSkill: string | null
  sessionId: string | null
  messages: ChatMessage[]
  latestLiveReply: ChatMessage | null
  telemetry: TelemetryEntry[]
  systemHealth: SystemHealth | null
  lastError: string | null
  pendingConfirmation: PendingConfirmation | null
  isResolvingConfirmation: boolean
  sendMessage: (text: string) => void
  sendConfirmationDecision: (confirmationId: string, approved: boolean) => void
  resetSession: () => void
  reconnect: () => void
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function readStoredSessionId(): string | null {
  try {
    return localStorage.getItem(SESSION_STORAGE_KEY)
  } catch {
    return null
  }
}

function writeStoredSessionId(sessionId: string | null): void {
  try {
    if (sessionId) {
      localStorage.setItem(SESSION_STORAGE_KEY, sessionId)
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY)
    }
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function useGenesisAgent(
  options: UseGenesisAgentOptions = {},
): UseGenesisAgentResult {
  const [connectionState, setConnectionState] =
    useState<ConnectionState>('connecting')
  const [agentStatus, setAgentStatus] = useState<AgentStatus>('idle')
  const [activeSkill, setActiveSkill] = useState<string | null>(null)
  const [sessionId, setSessionId] = useState<string | null>(() =>
    readStoredSessionId(),
  )
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [latestLiveReply, setLatestLiveReply] = useState<ChatMessage | null>(null)
  const [telemetry, setTelemetry] = useState<TelemetryEntry[]>([])
  const [systemHealth, setSystemHealth] = useState<SystemHealth | null>(null)
  const [lastError, setLastError] = useState<string | null>(null)
  const [pendingConfirmation, setPendingConfirmation] =
    useState<PendingConfirmation | null>(null)
  const [isResolvingConfirmation, setIsResolvingConfirmation] = useState(false)

  const sessionIdRef = useRef<string | null>(sessionId)
  sessionIdRef.current = sessionId

  const clientRef = useRef<RealtimeClientPort | null>(
    options.socketClient ?? null,
  )

  const pushTelemetry = useCallback(
    (event: string, status: AgentStatus, detail: string, timestamp?: string) => {
      const entry: TelemetryEntry = {
        id: createId('tel'),
        event,
        status,
        detail,
        timestamp: timestamp ?? new Date().toISOString(),
      }
      setTelemetry((prev) => [entry, ...prev].slice(0, MAX_TELEMETRY_ENTRIES))
    },
    [],
  )

  const handleServerEvent = useCallback(
    (serverEvent: AgentServerEvent) => {
      setAgentStatus(serverEvent.status)

      if (serverEvent.session_id && serverEvent.session_id !== sessionIdRef.current) {
        sessionIdRef.current = serverEvent.session_id
        setSessionId(serverEvent.session_id)
        writeStoredSessionId(serverEvent.session_id)
      }

      const data = serverEvent.data ?? {}

      switch (serverEvent.event) {
        case 'connected': {
          setLastError(null)
          pushTelemetry(
            'connected',
            serverEvent.status,
            typeof data.message === 'string'
              ? data.message
              : 'Conexión establecida con GÉNESIS.',
            serverEvent.timestamp,
          )
          break
        }
        case 'skill_start': {
          const skillName =
            typeof data.skill === 'string' ? data.skill : 'unknown_skill'
          setActiveSkill(skillName)
          pushTelemetry(
            'skill_start',
            serverEvent.status,
            `Ejecutando skill: ${skillName}`,
            serverEvent.timestamp,
          )
          break
        }
        case 'skill_end': {
          const skillName =
            typeof data.skill === 'string' ? data.skill : 'unknown_skill'
          setActiveSkill(null)
          pushTelemetry(
            'skill_end',
            serverEvent.status,
            `Skill completada: ${skillName}`,
            serverEvent.timestamp,
          )
          break
        }
        case 'confirmation_required': {
          const confirmationId =
            typeof data.confirmation_id === 'string' ? data.confirmation_id : ''
          if (!confirmationId) break

          const toolName =
            typeof data.tool_name === 'string' ? data.tool_name : 'unknown_tool'
          const title =
            typeof data.title === 'string' && data.title.trim()
              ? data.title.trim()
              : 'Confirmar acción'
          const summary =
            typeof data.summary === 'string' ? data.summary : ''
          const rawArgs =
            data.arguments &&
            typeof data.arguments === 'object' &&
            !Array.isArray(data.arguments)
              ? (data.arguments as Record<string, unknown>)
              : {}

          setPendingConfirmation({
            confirmationId,
            toolName,
            title,
            summary,
            arguments: rawArgs,
            timestamp: serverEvent.timestamp,
          })
          setIsResolvingConfirmation(false)
          pushTelemetry(
            'confirmation_required',
            serverEvent.status,
            `Autorización requerida: ${title}`,
            serverEvent.timestamp,
          )
          break
        }
        case 'confirmation_resolved': {
          const approved = Boolean(data.approved)
          const title =
            typeof data.title === 'string' && data.title.trim()
              ? data.title.trim()
              : 'Acción'
          setPendingConfirmation(null)
          setIsResolvingConfirmation(false)
          pushTelemetry(
            'confirmation_resolved',
            serverEvent.status,
            approved
              ? `Autorización aprobada: ${title}`
              : `Autorización cancelada: ${title}`,
            serverEvent.timestamp,
          )
          break
        }
        case 'reply': {
          const replyText = typeof data.reply === 'string' ? data.reply : ''
          const model = typeof data.model === 'string' ? data.model : null
          const toolsUsed = Array.isArray(data.tools_used)
            ? data.tools_used.filter((t): t is string => typeof t === 'string')
            : []

          const replyMessage: ChatMessage = {
            id: createId('msg'),
            role: 'assistant',
            content: replyText,
            model,
            toolsUsed,
            timestamp: serverEvent.timestamp,
          }

          setActiveSkill(null)
          setLastError(null)
          setMessages((prev) => [...prev, replyMessage])
          setLatestLiveReply(replyMessage)
          pushTelemetry(
            'reply',
            serverEvent.status,
            toolsUsed.length > 0
              ? `Respuesta generada (${toolsUsed.join(', ')})`
              : 'Respuesta generada',
            serverEvent.timestamp,
          )
          break
        }
        case 'error': {
          const detail =
            typeof data.detail === 'string'
              ? data.detail
              : 'Error reportado por el núcleo GÉNESIS.'
          setActiveSkill(null)
          setIsResolvingConfirmation(false)
          setLastError(detail)
          pushTelemetry(
            'error',
            serverEvent.status,
            detail,
            serverEvent.timestamp,
          )
          break
        }
        default: {
          if (serverEvent.status === 'idle') {
            setActiveSkill(null)
          }
          break
        }
      }
    },
    [pushTelemetry],
  )

  const connectSocket = useCallback(() => {
    if (!clientRef.current) {
      clientRef.current = new GenesisSocketClient()
    }
    setConnectionState('connecting')
    clientRef.current.connect({
      onOpen: () => {
        setConnectionState('connected')
        setLastError(null)
      },
      onClose: () => {
        setConnectionState('disconnected')
      },
      onReconnecting: (attempt) => {
        setConnectionState('reconnecting')
        pushTelemetry(
          'reconnecting',
          'error',
          `Reintentando conexión WebSocket (intento #${attempt})`,
        )
      },
      onEvent: handleServerEvent,
      onError: (message) => {
        setLastError(message)
      },
    })
  }, [handleServerEvent, pushTelemetry])

  useEffect(() => {
    let isMounted = true

    checkHealth()
      .then((health) => {
        if (isMounted) setSystemHealth(health)
      })
      .catch((error: unknown) => {
        if (isMounted) {
          const msg =
            error instanceof Error
              ? error.message
              : 'No se pudo consultar /health.'
          setLastError(msg)
        }
      })

    const initialSessionId = sessionIdRef.current
    if (initialSessionId) {
      getSessionHistory(initialSessionId)
        .then((history) => {
          if (isMounted) setMessages(history)
        })
        .catch((error: unknown) => {
          if (!isMounted) return
          if (error instanceof GenesisApiError && error.statusCode === 404) {
            sessionIdRef.current = null
            setSessionId(null)
            writeStoredSessionId(null)
          }
        })
    }

    connectSocket()

    return () => {
      isMounted = false
      clientRef.current?.disconnect()
    }
  }, [connectSocket])

  const sendMessage = useCallback(
    (text: string) => {
      const cleaned = text.trim()
      if (!cleaned) return

      const sent = clientRef.current?.send({
        message: cleaned,
        session_id: sessionIdRef.current,
        channel: 'web',
      })

      if (!sent) {
        setLastError('No hay conexión activa con GÉNESIS.')
        pushTelemetry('error', 'error', 'Intento de envío sin conexión WebSocket.')
        return
      }

      setLastError(null)
      setMessages((prev) => [
        ...prev,
        {
          id: createId('usr'),
          role: 'user',
          content: cleaned,
          timestamp: new Date().toISOString(),
        },
      ])
    },
    [pushTelemetry],
  )

  const sendConfirmationDecision = useCallback(
    (confirmationId: string, approved: boolean) => {
      if (!confirmationId) return

      setIsResolvingConfirmation(true)
      const sent = clientRef.current?.send({
        session_id: sessionIdRef.current,
        channel: 'web',
        confirmation_decision: {
          confirmation_id: confirmationId,
          approved,
        },
      })

      if (!sent) {
        setIsResolvingConfirmation(false)
        setLastError('No hay conexión activa con GÉNESIS.')
        pushTelemetry(
          'error',
          'error',
          'Intento de confirmar acción sin conexión WebSocket.',
        )
        return
      }

      setLastError(null)
    },
    [pushTelemetry],
  )

  const resetSession = useCallback(() => {
    sessionIdRef.current = null
    setSessionId(null)
    writeStoredSessionId(null)
    setMessages([])
    setLatestLiveReply(null)
    setActiveSkill(null)
    setPendingConfirmation(null)
    setIsResolvingConfirmation(false)
    setLastError(null)
    pushTelemetry('session_reset', 'idle', 'Sesión reiniciada por el usuario.')
  }, [pushTelemetry])

  const reconnect = useCallback(() => {
    clientRef.current?.disconnect()
    connectSocket()
  }, [connectSocket])

  return {
    connectionState,
    agentStatus,
    activeSkill,
    sessionId,
    messages,
    latestLiveReply,
    telemetry,
    systemHealth,
    lastError,
    pendingConfirmation,
    isResolvingConfirmation,
    sendMessage,
    sendConfirmationDecision,
    resetSession,
    reconnect,
  }
}
