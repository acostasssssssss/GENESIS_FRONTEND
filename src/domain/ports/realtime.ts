import type { RealtimeIncomingEvent } from '../entities/agent'

export interface ConfirmationDecisionPayload {
  confirmation_id: string
  approved: boolean
}

export interface RealtimeOutgoingMessage {
  message?: string
  session_id?: string | null
  channel?: string
  confirmation_decision?: ConfirmationDecisionPayload
}

export interface RealtimeClientHandlers {
  onOpen?: () => void
  onClose?: () => void
  onReconnecting?: (attempt: number) => void
  onEvent?: (event: RealtimeIncomingEvent) => void
  onError?: (message: string) => void
}

export interface RealtimeClientPort {
  connect(handlers: RealtimeClientHandlers): void
  disconnect(): void
  send(payload: RealtimeOutgoingMessage): boolean
  isConnected(): boolean
}
