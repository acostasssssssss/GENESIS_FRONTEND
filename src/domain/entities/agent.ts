export type AgentStatus =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'running_skill'
  | 'speaking'
  | 'error'

export type ConnectionState =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'

export type AgentEventName =
  | 'connected'
  | 'status'
  | 'skill_start'
  | 'skill_end'
  | 'confirmation_required'
  | 'confirmation_resolved'
  | 'reply'
  | 'error'
  | (string & {})

export interface PendingConfirmation {
  confirmationId: string
  toolName: string
  title: string
  summary: string
  arguments: Record<string, unknown>
  timestamp: string
}

export interface AgentServerEvent {
  event: AgentEventName
  status: AgentStatus
  session_id: string | null
  data: Record<string, unknown>
  timestamp: string
}

export type CliJobStatus = 'completed' | 'failed' | 'timeout' | (string & {})

export interface CliJobCompletedEvent {
  type: 'cli_job_completed'
  job_id: string
  project_name: string
  status: CliJobStatus
  duration_seconds: number | null
  report_path: string
  mini_summary: string
}

export type RealtimeIncomingEvent = AgentServerEvent | CliJobCompletedEvent

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  model?: string | null
  toolsUsed?: string[]
  timestamp: string
}

export interface TelemetryEntry {
  id: string
  event: string
  status: AgentStatus
  detail: string
  timestamp: string
}

export interface SystemHealth {
  status: string
  service: string
  version: string
  environment: string
  timestamp: string
}
