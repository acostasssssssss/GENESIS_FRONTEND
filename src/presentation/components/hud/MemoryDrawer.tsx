import { useState, type FormEvent } from 'react'
import { motion } from 'framer-motion'
import {
  AlertTriangle,
  Brain,
  Pencil,
  RefreshCw,
  Save,
  Trash2,
  X,
} from 'lucide-react'
import type { MemoryFact, MemoryFactInput } from '../../../domain/entities/memory'

export interface MemoryDrawerProps {
  facts: MemoryFact[]
  total: number
  selectedCategory: string
  isLoading: boolean
  isSaving: boolean
  deletingId: number | string | null
  memoryError: string | null
  onSelectCategory: (category: string) => void
  onRefresh: () => void
  onSaveFact: (input: MemoryFactInput) => Promise<boolean>
  onRemoveFact: (factId: number | string) => Promise<boolean>
  onClose: () => void
}

const CATEGORY_OPTIONS = [
  { id: 'identidad', label: 'Identidad' },
  { id: 'proyectos', label: 'Proyectos' },
  { id: 'preferencias', label: 'Preferencias' },
  { id: 'rutina', label: 'Rutina' },
  { id: 'general', label: 'General' },
]

const FILTER_OPTIONS = [
  { id: 'all', label: 'Todas' },
  ...CATEGORY_OPTIONS,
]

function normalizeCategoryForForm(cat: string): string {
  const lower = cat.toLowerCase()
  if (CATEGORY_OPTIONS.some((o) => o.id === lower)) return lower
  if (lower === 'profile') return 'identidad'
  if (lower === 'project') return 'proyectos'
  if (lower === 'preference' || lower === 'rule') return 'preferencias'
  return 'general'
}

export function MemoryDrawer({
  facts,
  total,
  selectedCategory,
  isLoading,
  isSaving,
  deletingId,
  memoryError,
  onSelectCategory,
  onRefresh,
  onSaveFact,
  onRemoveFact,
  onClose,
}: MemoryDrawerProps) {
  const [category, setCategory] = useState<string>('identidad')
  const [keyInput, setKeyInput] = useState<string>('')
  const [contentInput, setContentInput] = useState<string>('')

  const visibleFacts =
    selectedCategory === 'all'
      ? facts
      : facts.filter(
          (f) =>
            f.category.toLowerCase() === selectedCategory.toLowerCase() ||
            normalizeCategoryForForm(f.category) === selectedCategory.toLowerCase(),
        )

  const canSubmit =
    !isSaving && keyInput.trim().length > 0 && contentInput.trim().length > 0

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    const ok = await onSaveFact({
      category,
      key: keyInput.trim(),
      content: contentInput.trim(),
    })
    if (ok) {
      setKeyInput('')
      setContentInput('')
    }
  }

  const handleEdit = (fact: MemoryFact) => {
    setCategory(normalizeCategoryForForm(fact.category))
    setKeyInput(fact.key)
    setContentInput(fact.content)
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
        initial={{ x: 460, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 460, opacity: 0 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="fixed top-0 right-0 z-50 w-full sm:w-[420px] lg:w-[460px] h-[100dvh] holo-glass-3d sm:rounded-l-xl p-4 flex flex-col overflow-hidden"
      >
        {/* Cabecera */}
        <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2.5 shrink-0">
          <div className="flex items-center gap-2 text-cyan-300">
            <Brain className="w-4 h-4 shrink-0" />
            <h2 className="font-display text-xs tracking-[0.18em] uppercase">
              MEMORIA // PERFIL
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono-tech text-[11px] px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/25 text-cyan-300">
              {total}
            </span>
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              title="Refrescar recuerdos"
              className="p-1 rounded border border-cyan-500/25 text-slate-400 hover:text-cyan-200 hover:border-cyan-400/50 transition-colors cursor-pointer disabled:opacity-40"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Cerrar memoria"
              className="p-1 rounded border border-cyan-500/25 text-slate-400 hover:text-cyan-200 hover:border-cyan-400/50 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Error discreto */}
        {memoryError && (
          <div className="mt-2.5 flex items-center gap-2 px-3 py-1.5 rounded border border-rose-500/40 bg-rose-950/50 text-rose-200 font-mono-tech text-[11px] shrink-0">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span className="truncate">{memoryError}</span>
          </div>
        )}

        {/* Formulario rápido de guardado / edición */}
        <form
          onSubmit={handleSubmit}
          className="mt-3 p-3 rounded-lg border border-cyan-500/20 bg-slate-950/60 space-y-2 shrink-0"
        >
          <div className="grid grid-cols-2 gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Categoría del recuerdo"
              className="rounded border border-cyan-500/25 bg-slate-950/90 px-2.5 py-1.5 text-xs text-cyan-200 font-mono-tech focus:outline-none focus:border-cyan-400/60"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-slate-950">
                  {opt.label}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="clave (ej. ciudad)"
              className="rounded border border-cyan-500/25 bg-slate-950/90 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 font-mono-tech focus:outline-none focus:border-cyan-400/60"
            />
          </div>

          <textarea
            rows={2}
            value={contentInput}
            onChange={(e) => setContentInput(e.target.value)}
            placeholder="Detalle a recordar (ej. Vivo en Medellín y trabajo con FastAPI + React)"
            className="w-full resize-none rounded border border-cyan-500/25 bg-slate-950/90 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
          />

          <button
            type="submit"
            disabled={!canSubmit}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded border border-cyan-400/45 bg-cyan-500/15 text-cyan-100 hover:bg-cyan-500/25 font-mono-tech text-xs tracking-wider transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Guardando...' : 'Guardar recuerdo'}</span>
          </button>
        </form>

        {/* Filtros por categoría */}
        <div className="mt-3 flex flex-wrap gap-1.5 shrink-0">
          {FILTER_OPTIONS.map((opt) => {
            const active = selectedCategory === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelectCategory(opt.id)}
                className={`px-2.5 py-1 rounded-full border font-mono-tech text-[10px] tracking-wider uppercase transition-colors cursor-pointer ${
                  active
                    ? 'border-cyan-300/70 bg-cyan-400/20 text-cyan-100'
                    : 'border-cyan-500/20 bg-slate-950/50 text-slate-400 hover:text-cyan-200 hover:border-cyan-400/40'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>

        {/* Lista de recuerdos guardados */}
        <div className="mt-3 flex-1 min-h-0 overflow-y-auto pr-1 space-y-2.5">
          {visibleFacts.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-8 px-3 text-slate-500">
              <Brain className="w-6 h-6 mb-2 text-cyan-500/40" />
              <p className="font-mono-tech text-[11px] uppercase tracking-widest">
                SIN RECUERDOS EN ESTA CATEGORÍA
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Agrega uno arriba o cuéntaselo a GÉNESIS por voz.
              </p>
            </div>
          ) : (
            visibleFacts.map((fact) => {
              const isDeleting = deletingId === fact.id
              return (
                <div
                  key={fact.id}
                  className="rounded-lg border border-cyan-500/20 bg-slate-950/70 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-1.5 py-0.5 rounded border border-cyan-400/35 bg-cyan-500/10 text-cyan-300 font-mono-tech text-[10px] uppercase shrink-0">
                        {fact.category}
                      </span>
                      <span className="font-mono-tech text-xs text-slate-200 truncate">
                        {fact.key}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEdit(fact)}
                        title="Editar recuerdo"
                        className="p-1 rounded text-slate-400 hover:text-cyan-200 hover:bg-cyan-500/10 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => void onRemoveFact(fact.id)}
                        title="Eliminar recuerdo"
                        className="p-1 rounded text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
                    {fact.content}
                  </p>
                </div>
              )
            })
          )}
        </div>
      </motion.aside>
    </>
  )
}
