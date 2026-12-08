import type { RealtimeIncomingEvent } from '../../domain/entities/agent'
import type {
  RealtimeClientHandlers,
  RealtimeClientPort,
  RealtimeOutgoingMessage,
} from '../../domain/ports/realtime'
import { env } from '../config/env'

const INITIAL_RECONNECT_DELAY_MS = 1000
const MAX_RECONNECT_DELAY_MS = 15000

export class GenesisSocketClient implements RealtimeClientPort {
  private readonly url: string
  private socket: WebSocket | null = null
  private handlers: RealtimeClientHandlers = {}
  private shouldReconnect = false
  private reconnectAttempt = 0
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null

  constructor(url: string = env.wsUrl) {
    this.url = url
  }

  connect(handlers: RealtimeClientHandlers): void {
    this.handlers = handlers
    this.shouldReconnect = true
    this.reconnectAttempt = 0
    this.clearReconnectTimer()
    this.openSocket()
  }

  disconnect(): void {
    this.shouldReconnect = false
    this.clearReconnectTimer()
    if (this.socket) {
      this.socket.onopen = null
      this.socket.onmessage = null
      this.socket.onerror = null
      this.socket.onclose = null
      if (
        this.socket.readyState === WebSocket.OPEN ||
        this.socket.readyState === WebSocket.CONNECTING
      ) {
        this.socket.close()
      }
      this.socket = null
    }
  }

  send(payload: RealtimeOutgoingMessage): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return false
    }
    this.socket.send(JSON.stringify(payload))
    return true
  }

  isConnected(): boolean {
    return this.socket !== null && this.socket.readyState === WebSocket.OPEN
  }

  private openSocket(): void {
    if (!this.shouldReconnect) return

    const ws = new WebSocket(this.url)
    this.socket = ws

    ws.onopen = () => {
      if (!this.shouldReconnect) {
        ws.close()
        return
      }
      this.reconnectAttempt = 0
      this.handlers.onOpen?.()
    }

    ws.onmessage = (messageEvent: MessageEvent) => {
      if (typeof messageEvent.data !== 'string') return
      try {
        const parsed = JSON.parse(messageEvent.data) as RealtimeIncomingEvent
        this.handlers.onEvent?.(parsed)
      } catch {
        this.handlers.onError?.('Evento WebSocket con formato JSON inválido.')
      }
    }

    ws.onerror = () => {
      this.handlers.onError?.('Error de conexión en el canal WebSocket.')
    }

    ws.onclose = () => {
      this.socket = null
      if (!this.shouldReconnect) {
        this.handlers.onClose?.()
        return
      }
      this.scheduleReconnect()
    }
  }

  private scheduleReconnect(): void {
    this.reconnectAttempt += 1
    const delay = Math.min(
      INITIAL_RECONNECT_DELAY_MS * 2 ** (this.reconnectAttempt - 1),
      MAX_RECONNECT_DELAY_MS,
    )
    this.handlers.onReconnecting?.(this.reconnectAttempt)
    this.clearReconnectTimer()
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this.openSocket()
    }, delay)
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
  }
}
