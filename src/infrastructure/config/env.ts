const rawApiUrl =
  (import.meta.env.VITE_API_URL as string | undefined) || 'http://127.0.0.1:8000'
const rawWsUrl =
  (import.meta.env.VITE_WS_URL as string | undefined) || 'ws://127.0.0.1:8000/ws/chat'

export const env = {
  apiUrl: rawApiUrl.replace(/\/+$/, ''),
  wsUrl: rawWsUrl.trim(),
} as const
