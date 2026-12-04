import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Mic, Send, Sparkles, Terminal, X } from 'lucide-react'
import type {
  AgentStatus,
  ChatMessage,
  ConnectionState,
} from '../../../domain/entities/agent'

export interface CommandConsoleProps {
  messages: ChatMessage[]
  agentStatus: AgentStatus
  connectionState: ConnectionState
  onSendMessage: (text: string) => void
  onClose: () => void
}

const QUICK_COMMANDS = [
  'Reporta tu estado actual',
  '¿Qué hora es en Colombia?',
  '¿Qué sabes sobre mi proyecto principal?',
]

function formatTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '--:--:--'
  return date.toLocaleTimeString('es-CO', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export function renderFormattedText(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-cyan-100">
          {part.slice(2, -2)}
        </strong>
      )
    }
    return <span key={idx}>{part}</span>
  })
}

export function CommandConsole({
  messages,
  agentStatus,
  connectionState,
  onSendMessage,
  onClose,
}: CommandConsoleProps) {
  const [input, setInput] = useState('')
  const bottomRef = useRef<HTMLDivElement | null>(null)

  const isBusy = agentStatus === 'thinking' || agentStatus === 'running_skill'
  const isConnected = connectionState === 'connected'
  const canSend = isConnected && !isBusy && input.trim().length > 0

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, agentStatus])

  const handleSubmit = () => {
    if (!canSend) return
    onSendMessage(input.trim())
    setInput('')
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      handleSubmit()
    }
  }

  const handleQuickCommand = (command: string) => {
    if (!isConnected || isBusy) return
    onSendMessage(command)
  }

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
        className="fixed inset-0 z-40 bg-slate-950/45 backdrop-blur-[2px]"
        aria-hidden="true"
      />
      <motion.aside
        initial={{ x: 440, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 440, opacity: 0 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="fixed top-0 right-0 z-50 w-full sm:w-[400px] lg:w-[440px] h-[100dvh] holo-glass-3d sm:rounded-l-xl p-4 flex flex-col overflow-hidden"
      >
      {/* Encabezado táctico */}
      <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2.5 shrink-0">
        <div className="flex items-center gap-2 text-cyan-300">
          <Terminal className="w-4 h-4 shrink-0" />
          <h2 className="font-display text-xs tracking-[0.18em] uppercase">
            CONSOLA // COMANDOS
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono-tech text-[11px] px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/25 text-cyan-300">
            {messages.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            title="Cerrar consola"
            className="p-1 rounded border border-cyan-500/25 text-slate-400 hover:text-cyan-200 hover:border-cyan-400/50 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Historial de mensajes */}
      <div className="mt-3 flex-1 min-h-0 overflow-y-auto pr-1 space-y-3">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-6 px-2">
            <p className="font-mono-tech text-[11px] tracking-widest uppercase text-slate-400">
              CANAL LISTO PARA COMANDOS
            </p>
            <p className="text-xs text-slate-500 mt-1.5 mb-4">
              Selecciona un comando rápido o escribe tu instrucción abajo.
            </p>
            <div className="flex flex-col gap-2 w-full">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  disabled={!isConnected || isBusy}
                  onClick={() => handleQuickCommand(cmd)}
                  className="text-left px-3 py-2 rounded border border-cyan-500/25 bg-cyan-500/5 hover:bg-cyan-500/15 hover:border-cyan-400/50 text-xs text-cyan-200 font-mono-tech transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  &gt; {cmd}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => {
              const isUser = msg.role === 'user'
              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[92%] rounded-md px-3 py-2.5 border ${
                      isUser
                        ? 'border-cyan-500/35 bg-cyan-950/35 text-slate-100'
                        : 'border-emerald-500/25 bg-slate-950/75 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 mb-1 font-mono-tech text-[10px]">
                      <span
                        className={
                          isUser
                            ? 'text-cyan-300 tracking-wider'
                            : 'text-emerald-300 tracking-wider'
                        }
                      >
                        {isUser ? 'CARLOS // CMD' : 'GÉNESIS // CORE'}
                      </span>
                      <span className="text-slate-500">
                        {formatTime(msg.timestamp)}
                      </span>
                    </div>

                    <p className="text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                      {isUser ? msg.content : renderFormattedText(msg.content)}
                    </p>

                    {!isUser &&
                      ((msg.toolsUsed && msg.toolsUsed.length > 0) ||
                        msg.model) && (
                        <div className="mt-2 pt-1.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex flex-wrap items-center gap-1">
                            {msg.toolsUsed?.map((tool) => (
                              <span
                                key={tool}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-amber-400/40 bg-amber-500/10 text-amber-300 font-mono-tech text-[10px]"
                              >
                                <Sparkles className="w-2.5 h-2.5" />
                                {tool}
                              </span>
                            ))}
                          </div>
                          {msg.model && (
                            <span className="font-mono-tech text-[10px] text-slate-500">
                              {msg.model}
                            </span>
                          )}
                        </div>
                      )}
                  </div>
                </motion.div>
              )
            })}

            {isBusy && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-start"
              >
                <div className="rounded-md px-3 py-2 border border-indigo-400/35 bg-indigo-950/30 text-indigo-200 font-mono-tech text-[11px] flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-indigo-400 animate-ping" />
                  <span>
                    {agentStatus === 'running_skill'
                      ? 'Ejecutando herramienta...'
                      : 'GÉNESIS está procesando...'}
                  </span>
                </div>
              </motion.div>
            )}
          </>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Barra de entrada inferior */}
      <div className="mt-3 pt-2.5 border-t border-cyan-500/20 shrink-0">
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={!isConnected}
            placeholder={
              isConnected
                ? 'Escribe un comando para GÉNESIS... (Enter para enviar)'
                : 'Esperando conexión WebSocket...'
            }
            className="flex-1 resize-none rounded border border-cyan-500/25 bg-slate-950/80 px-3 py-2 text-xs sm:text-[13px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60 font-mono-tech disabled:opacity-50"
          />

          <button
            type="button"
            disabled
            title="Entrada de voz (Fase 5)"
            className="p-2.5 rounded border border-slate-700/60 bg-slate-900/60 text-slate-500 cursor-not-allowed shrink-0"
          >
            <Mic className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={!canSend}
            onClick={handleSubmit}
            title="Enviar comando"
            className="p-2.5 rounded border border-cyan-400/45 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25 hover:border-cyan-300/70 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </motion.aside>
    </>
  )
}
