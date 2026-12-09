import { useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  Brain,
  Pencil,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react'
import type { MemoryFact, MemoryFactInput } from '../../../domain/entities/memory'
import type { HoloTheme } from '../../theme/holoTheme'

export interface MemoryStationPanelProps {
  facts: MemoryFact[]
  total: number
  selectedCategory: string
  isLoading: boolean
  isSaving: boolean
  deletingId: number | string | null
  memoryError: string | null
  theme: HoloTheme
  onSelectCategory: (category: string) => void
  onRefresh: () => void
  onSaveFact: (input: MemoryFactInput) => Promise<boolean>
  onRemoveFact: (factId: number | string) => Promise<boolean>
}

const CATEGORY_OPTIONS = [
  { id: 'identidad', label: 'Identidad' },
  { id: 'proyectos', label: 'Proyectos' },
  { id: 'preferencias', label: 'Preferencias' },
  { id: 'rutina', label: 'Rutina' },
  { id: 'general', label: 'General' },
]

const FILTER_OPTIONS = [{ id: 'all', label: 'Todas' }, ...CATEGORY_OPTIONS]

function normalizeCategoryForForm(cat: string): string {
  const lower = cat.toLowerCase()
  if (CATEGORY_OPTIONS.some((o) => o.id === lower)) return lower
  if (lower === 'profile') return 'identidad'
  if (lower === 'project' || lower === 'proyecto') return 'proyectos'
  if (lower === 'preference' || lower === 'rule') return 'preferencias'
  return 'general'
}

export function MemoryStationPanel({
  facts,
  total,
  selectedCategory,
  isLoading,
  isSaving,
  deletingId,
  memoryError,
  theme,
  onSelectCategory,
  onRefresh,
  onSaveFact,
  onRemoveFact,
}: MemoryStationPanelProps) {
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
    <aside className="rounded-xl p-4 flex flex-col gap-2.5 h-full overflow-hidden">
      {/* Cabecera */}
      <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2 shrink-0">
        <div className="flex items-center gap-2">
          <Brain className="w-4 h-4 shrink-0" style={{ color: theme.secondary }} />
          <h2
            className="font-display text-xs tracking-[0.22em] uppercase"
            style={{ color: theme.secondary }}
          >
            MEMORIA // NÚCLEO
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono-tech text-[11px] px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/25 text-cyan-200">
            {total}
          </span>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            title="Actualizar recuerdos"
            className="p-1 rounded border border-cyan-500/25 text-slate-300 hover:text-cyan-200 hover:border-cyan-400/50 transition-colors cursor-pointer disabled:opacity-40"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filtros de categoría */}
      <div className="flex flex-wrap gap-1.5 shrink-0">
        {FILTER_OPTIONS.map((opt) => {
          const active = selectedCategory === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelectCategory(opt.id)}
              className={`px-2 py-0.5 rounded-full font-mono-tech text-[10px] tracking-wider border transition-colors cursor-pointer ${
                active
                  ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                  : 'border-slate-700/70 bg-slate-900/60 text-slate-400 hover:text-slate-200'
              }`}
            >
              {opt.label}
            </button>
          )
        })}
      </div>

      {memoryError && (
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-rose-500/40 bg-rose-950/40 text-rose-200 font-mono-tech text-[11px] shrink-0">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-400" />
          <span className="truncate">{memoryError}</span>
        </div>
      )}

      {/* Lista de recuerdos */}
      <div
        data-orbital-no-drag="true"
        className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1"
      >
        {visibleFacts.length === 0 ? (
          <p className="font-mono-tech text-xs text-slate-500 text-center py-6">
            {isLoading ? 'Cargando recuerdos...' : 'Sin recuerdos en esta categoría.'}
          </p>
        ) : (
          visibleFacts.map((fact) => (
            <div
              key={fact.id}
              className="rounded-lg border border-cyan-500/20 bg-slate-950/60 px-2.5 py-2 flex items-start justify-between gap-2"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono-tech text-[9px] uppercase px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                    {fact.category}
                  </span>
                  <span className="font-mono-tech text-[11px] font-semibold text-slate-100 truncate">
                    {fact.key}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-300 leading-snug break-words line-clamp-3">
                  {fact.content}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleEdit(fact)}
                  title="Editar"
                  className="p-1 rounded text-slate-400 hover:text-cyan-200 hover:bg-cyan-500/10 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  disabled={deletingId === fact.id}
                  onClick={() => void onRemoveFact(fact.id)}
                  title="Eliminar"
                  className="p-1 rounded text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer disabled:opacity-40"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Formulario compacto de guardado rápido */}
      <form
        onSubmit={handleSubmit}
        data-orbital-no-drag="true"
        className="border-t border-cyan-500/20 pt-2 flex flex-col gap-1.5 shrink-0"
      >
        <div className="flex gap-1.5">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="bg-slate-950/80 border border-cyan-500/25 rounded px-2 py-1 font-mono-tech text-[11px] text-slate-200 focus:outline-none focus:border-cyan-400"
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder="Clave corta..."
            className="flex-1 min-w-0 bg-slate-950/80 border border-cyan-500/25 rounded px-2 py-1 font-mono-tech text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
        </div>
        <div className="flex gap-1.5">
          <input
            type="text"
            value={contentInput}
            onChange={(e) => setContentInput(e.target.value)}
            placeholder="Dato o preferencia a recordar..."
            className="flex-1 min-w-0 bg-slate-950/80 border border-cyan-500/25 rounded px-2 py-1 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <button
            type="submit"
            disabled={!canSubmit}
            className="px-2.5 py-1 rounded border border-cyan-400/50 bg-cyan-500/20 text-cyan-100 hover:bg-cyan-500/30 font-mono-tech text-[11px] flex items-center gap-1 cursor-pointer disabled:opacity-40"
          >
            <Save className="w-3 h-3" />
            <span>Guardar</span>
          </button>
        </div>
      </form>
    </aside>
  )
}
