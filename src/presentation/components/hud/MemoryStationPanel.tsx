import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  Brain,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  FolderGit2,
  Pencil,
  Pin,
  PinOff,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import type { MemoryFact, MemoryFactInput } from '../../../domain/entities/memory'
import type { HoloTheme } from '../../theme/holoTheme'
import {
  extractMemoryPaths,
  getPathBadgeClasses,
  groupProjectMemories,
  isFactPinned,
} from './memoryHelpers'

export interface MemoryStationPanelProps {
  facts: MemoryFact[]
  total: number
  selectedCategory: string
  isLoading: boolean
  isSaving: boolean
  deletingId: number | string | null
  memoryError: string | null
  theme: HoloTheme
  isActive?: boolean
  onSelectCategory: (category: string) => void
  onRefresh: () => void
  onSaveFact: (input: MemoryFactInput) => Promise<boolean>
  onTogglePin: (fact: MemoryFact) => Promise<boolean>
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

function normalizeCategory(cat: string): string {
  const lower = (cat || '').toLowerCase().trim()
  if (CATEGORY_OPTIONS.some((o) => o.id === lower)) return lower
  if (lower === 'profile') return 'identidad'
  if (lower === 'project' || lower === 'proyecto') return 'proyectos'
  if (lower === 'preference' || lower === 'rule') return 'preferencias'
  return 'general'
}

type SatelliteMode = 'closed' | 'edit' | 'create'

export function MemoryStationPanel({
  facts,
  total,
  selectedCategory,
  isLoading,
  isSaving,
  deletingId,
  memoryError,
  theme,
  isActive = true,
  onSelectCategory,
  onRefresh,
  onSaveFact,
  onTogglePin,
  onRemoveFact,
}: MemoryStationPanelProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [satelliteMode, setSatelliteMode] = useState<SatelliteMode>('closed')
  const [selectedFactId, setSelectedFactId] = useState<number | string | null>(null)
  const [formCategory, setFormCategory] = useState<string>('identidad')
  const [formKey, setFormKey] = useState<string>('')
  const [formContent, setFormContent] = useState<string>('')
  const [formPinned, setFormPinned] = useState<boolean>(false)
  const [showRawEditor, setShowRawEditor] = useState<boolean>(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | string | null>(null)
  const [copiedPath, setCopiedPath] = useState<string | null>(null)
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({})

  // Cierre automático del satélite si el usuario gira el carrusel fuera de Memoria
  useEffect(() => {
    if (!isActive && satelliteMode !== 'closed') {
      setSatelliteMode('closed')
      setSelectedFactId(null)
      setConfirmDeleteId(null)
    }
  }, [isActive, satelliteMode])

  // Cierre con Escape
  useEffect(() => {
    if (satelliteMode === 'closed') return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setSatelliteMode('closed')
        setSelectedFactId(null)
        setConfirmDeleteId(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [satelliteMode])

  const togglePin = (fact: MemoryFact, e?: ReactMouseEvent) => {
    e?.stopPropagation()
    if (selectedFactId === fact.id) {
      setFormPinned(!isFactPinned(fact))
    }
    void onTogglePin(fact)
  }

  const handleCopyPath = async (path: string, e?: ReactMouseEvent) => {
    e?.stopPropagation()
    try {
      await navigator.clipboard.writeText(path)
      setCopiedPath(path)
      setTimeout(() => {
        setCopiedPath((prev) => (prev === path ? null : prev))
      }, 1800)
    } catch {
      // Ignorar si clipboard no está disponible
    }
  }

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: facts.length }
    for (const opt of CATEGORY_OPTIONS) counts[opt.id] = 0
    for (const f of facts) {
      const norm = normalizeCategory(f.category)
      counts[norm] = (counts[norm] ?? 0) + 1
    }
    return counts
  }, [facts])

  const filteredFacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const base =
      selectedCategory === 'all'
        ? facts
        : facts.filter(
            (f) =>
              f.category.toLowerCase() === selectedCategory.toLowerCase() ||
              normalizeCategory(f.category) === selectedCategory.toLowerCase(),
          )

    const matched = q
      ? base.filter(
          (f) =>
            f.key.toLowerCase().includes(q) ||
            f.content.toLowerCase().includes(q) ||
            f.category.toLowerCase().includes(q),
        )
      : base

    // Fijados siempre arriba (fuente de verdad: is_pinned del backend)
    return [...matched].sort((a, b) => {
      const aPinned = isFactPinned(a) ? 1 : 0
      const bPinned = isFactPinned(b) ? 1 : 0
      return bPinned - aPinned
    })
  }, [facts, selectedCategory, searchQuery])

  const { pinnedFacts, projectGroups, regularFacts } = useMemo(() => {
    const pinned: MemoryFact[] = []
    const unpinned: MemoryFact[] = []
    for (const f of filteredFacts) {
      if (isFactPinned(f)) pinned.push(f)
      else unpinned.push(f)
    }
    const grouped = groupProjectMemories(unpinned)
    return {
      pinnedFacts: pinned,
      projectGroups: grouped.groups,
      regularFacts: grouped.ungrouped,
    }
  }, [filteredFacts])

  const selectedFact = useMemo(
    () => facts.find((f) => f.id === selectedFactId) ?? null,
    [facts, selectedFactId],
  )

  const openEditSatellite = (fact: MemoryFact) => {
    setSelectedFactId(fact.id)
    setFormCategory(normalizeCategory(fact.category))
    setFormKey(fact.key)
    setFormContent(fact.content)
    setFormPinned(isFactPinned(fact))
    setShowRawEditor(false)
    setConfirmDeleteId(null)
    setSatelliteMode('edit')
  }

  const openCreateSatellite = () => {
    setSelectedFactId(null)
    setFormCategory(
      selectedCategory === 'all' ? 'identidad' : normalizeCategory(selectedCategory),
    )
    setFormKey('')
    setFormContent('')
    setFormPinned(false)
    setShowRawEditor(false)
    setConfirmDeleteId(null)
    setSatelliteMode('create')
  }

  const closeSatellite = () => {
    setSatelliteMode('closed')
    setSelectedFactId(null)
    setShowRawEditor(false)
    setConfirmDeleteId(null)
  }

  const canSubmit =
    !isSaving && formKey.trim().length > 0 && formContent.trim().length > 0

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    const currentPinned =
      satelliteMode === 'edit' && selectedFact
        ? isFactPinned(selectedFact)
        : formPinned
    const ok = await onSaveFact({
      category: formCategory,
      key: formKey.trim(),
      content: formContent.trim(),
      is_pinned: currentPinned,
    })
    if (ok) {
      closeSatellite()
    }
  }

  const handleDeleteClick = async () => {
    if (!selectedFact) return
    if (confirmDeleteId !== selectedFact.id) {
      setConfirmDeleteId(selectedFact.id)
      return
    }
    const ok = await onRemoveFact(selectedFact.id)
    if (ok) {
      closeSatellite()
    }
  }

  const isSatelliteOpen = satelliteMode !== 'closed' && isActive

  const satellitePaths = useMemo(
    () => extractMemoryPaths(formContent),
    [formContent],
  )

  const renderFactCard = (fact: MemoryFact) => {
    const pinned = isFactPinned(fact)
    const isSelected = isSatelliteOpen && selectedFactId === fact.id
    const paths = extractMemoryPaths(fact.content)

    return (
      <div
        key={fact.id}
        role="button"
        tabIndex={0}
        onClick={() => openEditSatellite(fact)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            openEditSatellite(fact)
          }
        }}
        className={`memory-item-card group rounded-lg border px-2.5 py-2 cursor-pointer transition-all ${
          isSelected
            ? 'border-cyan-300/80 bg-cyan-500/15 shadow-[0_0_18px_rgba(34,211,238,0.28)]'
            : pinned
              ? 'border-amber-400/35 border-l-2 border-l-amber-400/85 bg-amber-950/15 hover:border-amber-300/60 hover:bg-amber-950/25'
              : 'border-cyan-500/20 bg-slate-950/65 hover:border-cyan-400/55 hover:bg-slate-900/80'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              {pinned && (
                <Pin className="w-2.5 h-2.5 text-amber-300 shrink-0 fill-amber-300/40" />
              )}
              <span className="font-mono-tech text-[9px] uppercase px-1.5 py-0.5 rounded bg-cyan-500/12 text-cyan-300 border border-cyan-500/25">
                {fact.category}
              </span>
              <span className="font-mono-tech text-[11px] font-semibold text-slate-100 truncate">
                {fact.key}
              </span>
            </div>

            {paths.length > 0 ? (
              <div className="mt-1.5 space-y-1">
                {paths.slice(0, 2).map((item) => {
                  const isCopied = copiedPath === item.path
                  return (
                    <div
                      key={item.path}
                      className="flex items-center justify-between gap-1.5 rounded border border-cyan-500/20 bg-slate-950/85 px-2 py-1"
                    >
                      <div className="min-w-0 flex items-center gap-1.5">
                        <span
                          className={`font-mono-tech text-[8px] px-1.5 py-0.2 rounded uppercase shrink-0 ${getPathBadgeClasses(item.label)}`}
                        >
                          {item.label}
                        </span>
                        <span className="font-mono-tech text-[10px] text-slate-300 truncate">
                          {item.path}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => void handleCopyPath(item.path, e)}
                        title="Copiar ruta"
                        className="shrink-0 px-1.5 py-0.5 rounded border border-cyan-500/25 text-[9px] font-mono-tech text-cyan-200 hover:bg-cyan-500/20 flex items-center gap-1 cursor-pointer"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-2.5 h-2.5 text-emerald-300" />
                            <span className="text-emerald-300">Copiado</span>
                          </>
                        ) : (
                          <Copy className="w-2.5 h-2.5" />
                        )}
                      </button>
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="mt-1 text-[11px] text-slate-300 leading-snug break-words line-clamp-2">
                {fact.content}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={(e) => togglePin(fact, e)}
            title={pinned ? 'Desfijar recuerdo' : 'Fijar arriba'}
            className={`p-1 rounded shrink-0 transition-colors cursor-pointer ${
              pinned
                ? 'text-amber-300 hover:bg-amber-500/15'
                : 'text-slate-500 opacity-70 group-hover:opacity-100 hover:text-cyan-200 hover:bg-cyan-500/10'
            }`}
          >
            {pinned ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div
      className="memory-3d-stage relative h-full flex items-center justify-center"
      onPointerDown={(e) => {
        if (isSatelliteOpen) e.stopPropagation()
      }}
    >
      {/* A. Tarjeta Madre (MEMORIA // NÚCLEO) */}
      <motion.aside
        layout
        animate={{
          rotateY: isSatelliteOpen ? 5 : 0,
        }}
        transition={{ type: 'spring', stiffness: 260, damping: 28 }}
        style={{
          width: isSatelliteOpen
            ? 'clamp(320px, 31vw, 420px)'
            : 'clamp(360px, 38vw, 480px)',
          maxWidth: '92vw',
          transformStyle: 'preserve-3d',
        }}
        className={`relative z-20 shrink-0 h-full max-h-[min(68vh,560px)] rounded-xl p-4 flex flex-col gap-2.5 overflow-hidden ${
          isActive
            ? 'holo-glass-3d orbital-card-focused'
            : 'holo-orbital-side-card'
        } ${isSatelliteOpen ? 'memory-mother-dimmed hidden md:flex' : ''}`}
      >
        {/* Cabecera limpia sin recortes */}
        <div className="flex items-center justify-between gap-2 border-b border-cyan-500/20 pb-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Brain className="w-4 h-4 shrink-0" style={{ color: theme.secondary }} />
            <h2
              className="font-display text-xs tracking-[0.18em] uppercase whitespace-nowrap"
              style={{ color: theme.secondary }}
            >
              MEMORIA // NÚCLEO
            </h2>
            <span className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/25 text-cyan-200 shrink-0">
              {total}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={openCreateSatellite}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full border border-cyan-400/60 bg-cyan-500/20 text-cyan-100 hover:bg-cyan-500/30 font-mono-tech text-[10px] tracking-wider uppercase transition-colors cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Nuevo</span>
            </button>
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              title="Actualizar recuerdos"
              className="p-1.5 rounded-full border border-cyan-500/25 text-slate-300 hover:text-cyan-200 hover:border-cyan-400/50 transition-colors cursor-pointer disabled:opacity-40"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Buscador instantáneo compacto */}
        <div
          data-orbital-no-drag="true"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-cyan-500/25 bg-slate-950/75 shrink-0"
        >
          <Search className="w-3.5 h-3.5 text-cyan-300/75 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por clave, contenido o ruta..."
            className="flex-1 min-w-0 bg-transparent text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-slate-400 hover:text-slate-200 cursor-pointer"
              title="Limpiar búsqueda"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Filtros por categoría con contador */}
        <div className="flex flex-wrap gap-1 shrink-0">
          {FILTER_OPTIONS.map((opt) => {
            const active = selectedCategory === opt.id
            const count = categoryCounts[opt.id] ?? 0
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelectCategory(opt.id)}
                className={`px-2 py-0.5 rounded-full font-mono-tech text-[10px] tracking-wider border transition-colors cursor-pointer flex items-center gap-1 ${
                  active
                    ? 'border-cyan-400/65 bg-cyan-500/22 text-cyan-100'
                    : 'border-slate-700/70 bg-slate-900/65 text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>{opt.label}</span>
                <span className="text-[9px] opacity-70">{count}</span>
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

        {/* Lista de recuerdos (ocupa todo el alto restante) */}
        <div
          data-orbital-no-drag="true"
          onWheel={(e) => e.stopPropagation()}
          className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1"
        >
          {filteredFacts.length === 0 ? (
            <p className="font-mono-tech text-xs text-slate-500 text-center py-8">
              {isLoading
                ? 'Cargando recuerdos...'
                : searchQuery
                  ? 'Sin coincidencias para tu búsqueda.'
                  : 'Sin recuerdos en esta categoría.'}
            </p>
          ) : (
            <>
              {/* Fijados arriba */}
              {pinnedFacts.length > 0 && (
                <div className="space-y-1.5">
                  <p className="font-mono-tech text-[9px] tracking-[0.2em] text-amber-300/80 uppercase px-1">
                    FIJADOS ({pinnedFacts.length})
                  </p>
                  {pinnedFacts.map(renderFactCard)}
                </div>
              )}

              {/* Agrupación inteligente por prefijo de proyecto */}
              {projectGroups.map((group) => {
                const isCollapsed = Boolean(collapsedGroups[group.groupKey])
                return (
                  <div
                    key={group.groupKey}
                    className="rounded-lg border border-cyan-500/25 bg-slate-950/45 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedGroups((prev) => ({
                          ...prev,
                          [group.groupKey]: !prev[group.groupKey],
                        }))
                      }
                      className="w-full flex items-center justify-between px-2.5 py-1.5 bg-cyan-500/10 hover:bg-cyan-500/15 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 font-mono-tech text-[10px] tracking-[0.16em] text-cyan-200 uppercase">
                        <FolderGit2 className="w-3.5 h-3.5 text-cyan-300" />
                        <span>{group.displayName}</span>
                      </span>
                      <span className="flex items-center gap-1 font-mono-tech text-[10px] text-cyan-300/80">
                        <span>{group.facts.length}</span>
                        {isCollapsed ? (
                          <ChevronRight className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </span>
                    </button>

                    {!isCollapsed && (
                      <div className="p-1.5 space-y-1.5">
                        {group.facts.map(renderFactCard)}
                      </div>
                    )}
                  </div>
                )
              })}

              {/* Recuerdos individuales */}
              {regularFacts.length > 0 && (
                <div className="space-y-1.5">
                  {regularFacts.map(renderFactCard)}
                </div>
              )}
            </>
          )}
        </div>
      </motion.aside>

      {/* Conector holográfico real + B. Panel Satélite Extruido en 3D */}
      <AnimatePresence>
        {isSatelliteOpen && (
          <motion.div
            key="memory-satellite-wrapper"
            initial={{ opacity: 0, x: -18, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -18, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 280, damping: 28 }}
            style={{ transformStyle: 'preserve-3d' }}
            className="flex items-center h-full max-h-[min(68vh,560px)] shrink-0"
          >
            {/* Conector holográfico anclado entre borde derecho Madre y borde izquierdo Inspector */}
            <div
              aria-hidden="true"
              className="pointer-events-none hidden md:flex items-center shrink-0"
              style={{ width: 'clamp(28px, 2.8vw, 40px)' }}
            >
              <span className="w-2 h-2 -ml-1 rounded-full bg-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.95)] shrink-0" />
              <span className="memory-connector-beam flex-1 h-[1.5px] bg-gradient-to-r from-cyan-300/90 via-cyan-400/70 to-cyan-300/90" />
              <span className="w-2 h-2 -mr-1 rounded-full bg-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.95)] shrink-0" />
            </div>

            {/* Panel Satélite 3D (Inspector / Editor / Creador) */}
            <motion.section
              key="memory-satellite"
              data-orbital-no-drag="true"
              onWheel={(e) => e.stopPropagation()}
              initial={{
                rotateY: -12,
                z: 10,
              }}
              animate={{
                rotateY: -6,
                z: 36,
              }}
              exit={{
                rotateY: -12,
                z: 0,
              }}
              transition={{ type: 'spring', stiffness: 280, damping: 26 }}
              style={{
                width: 'clamp(410px, 38vw, 540px)',
                maxWidth: '92vw',
                transformStyle: 'preserve-3d',
              }}
              className="relative z-30 shrink-0 h-full max-h-[min(68vh,560px)] rounded-xl holo-glass-3d orbital-card-focused memory-satellite-glass p-4 flex flex-col overflow-hidden"
            >
              {/* Cabecera fija sin recortes */}
              <div className="flex items-center justify-between gap-2 border-b border-cyan-500/25 pb-2.5 shrink-0">
                <span className="font-display text-xs tracking-[0.18em] text-cyan-200 uppercase whitespace-nowrap">
                  {satelliteMode === 'create'
                    ? 'NUEVA // MEMORIA'
                    : 'INSPECTOR // MEMORIA'}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {satelliteMode === 'edit' && selectedFact ? (
                    <button
                      type="button"
                      onClick={() => togglePin(selectedFact)}
                      title={
                        isFactPinned(selectedFact)
                          ? 'Desfijar recuerdo'
                          : 'Fijar recuerdo arriba'
                      }
                      className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                        isFactPinned(selectedFact)
                          ? 'border-amber-400/60 bg-amber-500/20 text-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.25)]'
                          : 'border-cyan-500/25 text-slate-300 hover:text-cyan-200 hover:border-cyan-400/50'
                      }`}
                    >
                      {isFactPinned(selectedFact) ? (
                        <PinOff className="w-3.5 h-3.5" />
                      ) : (
                        <Pin className="w-3.5 h-3.5" />
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setFormPinned((prev) => !prev)}
                      title={formPinned ? 'No fijar al guardar' : 'Fijar al guardar'}
                      className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                        formPinned
                          ? 'border-amber-400/60 bg-amber-500/20 text-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.25)]'
                          : 'border-cyan-500/25 text-slate-300 hover:text-cyan-200 hover:border-cyan-400/50'
                      }`}
                    >
                      {formPinned ? (
                        <PinOff className="w-3.5 h-3.5" />
                      ) : (
                        <Pin className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={closeSatellite}
                    title="Cerrar panel (Esc)"
                    className="p-1.5 rounded-lg border border-cyan-500/25 text-slate-300 hover:text-cyan-100 hover:border-cyan-400/55 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Formulario flex-col con cuerpo con scroll interno + footer fijo siempre visible */}
              <form
                onSubmit={handleSave}
                className="flex-1 min-h-0 flex flex-col overflow-hidden pt-2.5"
              >
                <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto pr-1 pb-2">
                  {/* Grilla proporcional 12 columnas: Categoría (4) + Clave (8) */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 shrink-0">
                    <div className="sm:col-span-4 flex flex-col gap-1">
                      <label className="font-mono-tech text-[9px] tracking-wider text-slate-400 uppercase">
                        Categoría
                      </label>
                      <select
                        value={formCategory}
                        onChange={(e) => setFormCategory(e.target.value)}
                        className="w-full rounded-lg border border-cyan-500/30 bg-slate-950/85 px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
                      >
                        {CATEGORY_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-8 flex flex-col gap-1 min-w-0">
                      <label className="font-mono-tech text-[9px] tracking-wider text-slate-400 uppercase">
                        Clave
                      </label>
                      <input
                        type="text"
                        value={formKey}
                        onChange={(e) => setFormKey(e.target.value)}
                        placeholder="ej. creditrack_backend_description"
                        className="w-full rounded-lg border border-cyan-500/30 bg-slate-950/85 px-2.5 py-1.5 font-mono-tech text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                      />
                    </div>
                  </div>

                  {/* Rutas detectadas a ancho completo en 2 filas */}
                  {satellitePaths.length > 0 && (
                    <div className="space-y-1.5 shrink-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tech text-[9px] tracking-wider text-cyan-300/85 uppercase">
                          Rutas detectadas ({satellitePaths.length})
                        </span>
                        {satelliteMode === 'edit' && (
                          <button
                            type="button"
                            onClick={() => setShowRawEditor((prev) => !prev)}
                            className="px-2 py-0.5 rounded border border-cyan-500/30 bg-slate-900/75 text-cyan-200/90 hover:text-cyan-100 hover:border-cyan-400/55 font-mono-tech text-[10px] flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Pencil className="w-2.5 h-2.5" />
                            <span>
                              {showRawEditor ? 'Ocultar editor' : 'Editar texto'}
                            </span>
                          </button>
                        )}
                      </div>
                      {satellitePaths.map((item) => {
                        const isCopied = copiedPath === item.path
                        return (
                          <div
                            key={item.path}
                            className="rounded-lg border border-cyan-500/25 bg-slate-950/90 px-2.5 py-2 space-y-1.5"
                          >
                            {/* Fila superior: Badge de tipo + botón Copiar */}
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`inline-flex items-center font-mono-tech text-[9px] font-semibold tracking-wider px-2 py-0.5 rounded uppercase ${getPathBadgeClasses(item.label)}`}
                              >
                                {item.label}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => void handleCopyPath(item.path, e)}
                                className="shrink-0 px-2 py-0.5 rounded border border-cyan-400/35 bg-cyan-500/15 text-cyan-100 hover:bg-cyan-500/25 font-mono-tech text-[10px] flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                {isCopied ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-300" />
                                    <span className="text-emerald-300">Copiado</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>Copiar</span>
                                  </>
                                )}
                              </button>
                            </div>
                            {/* Fila inferior: Ruta completa al 100% del ancho */}
                            <p className="font-mono-tech text-xs text-slate-100 break-all leading-relaxed select-all">
                              {item.path}
                            </p>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {/* Contenido completo: oculto por defecto en registros con rutas (salvo + Nuevo o showRawEditor) */}
                  {(satelliteMode === 'create' ||
                    satellitePaths.length === 0 ||
                    showRawEditor) && (
                    <div
                      className={
                        satelliteMode === 'create' || satellitePaths.length === 0
                          ? 'flex-1 min-h-0 flex flex-col gap-1'
                          : 'flex flex-col gap-1 shrink-0'
                      }
                    >
                      <label className="font-mono-tech text-[9px] tracking-wider text-slate-400 uppercase shrink-0">
                        Contenido completo
                      </label>
                      <textarea
                        value={formContent}
                        onChange={(e) => setFormContent(e.target.value)}
                        placeholder="Escribe el recuerdo, preferencias o rutas del proyecto..."
                        className={
                          satelliteMode === 'create' || satellitePaths.length === 0
                            ? 'w-full flex-1 h-full min-h-[220px] resize-none rounded-lg border border-cyan-500/30 bg-slate-950/85 p-2.5 text-xs text-slate-100 leading-relaxed placeholder:text-slate-500 focus:outline-none focus:border-cyan-400'
                            : 'w-full min-h-[130px] resize-y rounded-lg border border-cyan-500/30 bg-slate-950/85 p-2.5 text-xs text-slate-100 leading-relaxed placeholder:text-slate-500 focus:outline-none focus:border-cyan-400'
                        }
                      />
                    </div>
                  )}
                </div>

                {/* Footer fijo siempre visible sin scroll */}
                <div className="flex items-center justify-between gap-2 pt-2.5 mt-1 border-t border-cyan-500/20 shrink-0">
                  {satelliteMode === 'edit' && selectedFact ? (
                    <button
                      type="button"
                      disabled={deletingId === selectedFact.id}
                      onClick={() => void handleDeleteClick()}
                      className={`px-3 py-1.5 rounded-lg border font-mono-tech text-[10px] tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 ${
                        confirmDeleteId === selectedFact.id
                          ? 'border-rose-400 bg-rose-500/30 text-rose-100'
                          : 'border-rose-500/35 bg-rose-950/40 text-rose-300 hover:bg-rose-500/20'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {confirmDeleteId === selectedFact.id
                          ? 'Confirmar borrado'
                          : 'Eliminar'}
                      </span>
                    </button>
                  ) : (
                    <span />
                  )}

                  <button
                    type="submit"
                    disabled={!canSubmit}
                    className="px-4 py-1.5 rounded-lg border border-cyan-400/60 bg-cyan-500/25 text-cyan-100 hover:bg-cyan-500/35 font-mono-tech text-[11px] tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSaving ? 'Guardando...' : 'Guardar'}</span>
                  </button>
                </div>
              </form>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
