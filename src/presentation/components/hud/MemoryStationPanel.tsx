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
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | string | null>(null)
  const [copiedPath, setCopiedPath] = useState<string | null>(null)
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({})
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1366,
  )

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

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
    setConfirmDeleteId(null)
    setSatelliteMode('create')
  }

  const closeSatellite = () => {
    setSatelliteMode('closed')
    setSelectedFactId(null)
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
  const isWideViewport = viewportWidth >= 1280

  // Coreografía 3D coordinada: en >=1280px usa desplazamientos amplios; en 1366/estrechos ajusta proporcionalmente
  const motherShiftX = isSatelliteOpen ? (isWideViewport ? -155 : -118) : 0
  const motherRotateY = isSatelliteOpen ? (isWideViewport ? 9 : 7) : 0
  const motherScale = isSatelliteOpen ? 0.95 : 1

  const satelliteShiftX = isWideViewport ? 225 : 182
  const satelliteRotateY = isWideViewport ? -11 : -8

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
                        <span className="font-mono-tech text-[8px] px-1 py-0.2 rounded bg-cyan-400/15 text-cyan-200 uppercase shrink-0">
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
      className="memory-3d-stage relative w-full h-full flex items-center justify-center"
      onPointerDown={(e) => {
        if (isSatelliteOpen) e.stopPropagation()
      }}
    >
      {/* A. Tarjeta Madre (MEMORIA // NÚCLEO) */}
      <motion.aside
        animate={{
          x: motherShiftX,
          rotateY: motherRotateY,
          scale: motherScale,
        }}
        transition={{ type: 'spring', stiffness: 260, damping: 28 }}
        className={`relative z-20 w-[92vw] sm:w-[440px] lg:w-[470px] h-full rounded-xl p-4 flex flex-col gap-2.5 overflow-hidden ${
          isActive
            ? 'holo-glass-3d orbital-card-focused'
            : 'holo-orbital-side-card'
        }`}
      >
        {/* Cabecera limpia */}
        <div className="flex items-center justify-between gap-2 border-b border-cyan-500/20 pb-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Brain className="w-4 h-4 shrink-0" style={{ color: theme.secondary }} />
            <h2
              className="font-display text-xs tracking-[0.2em] uppercase truncate"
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

      {/* Conector holográfico + B. Panel Satélite Extruido en 3D */}
      <AnimatePresence>
        {isSatelliteOpen && (
          <>
            {/* Línea y nodo holográfico conector entre Tarjeta Madre y Satélite */}
            <motion.div
              key="memory-connector"
              initial={{ opacity: 0, scaleX: 0 }}
              animate={{ opacity: 1, scaleX: 1 }}
              exit={{ opacity: 0, scaleX: 0 }}
              transition={{ duration: 0.22 }}
              className="pointer-events-none hidden md:flex items-center absolute z-25"
              style={{
                left: '50%',
                transform: `translateX(${isWideViewport ? 30 : 20}px)`,
                width: isWideViewport ? '42px' : '28px',
              }}
            >
              <span className="w-2 h-2 rounded-full bg-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.9)]" />
              <span className="flex-1 h-[1.5px] bg-gradient-to-r from-cyan-300/85 via-cyan-400/60 to-cyan-300/85" />
              <span className="w-2 h-2 rounded-full bg-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.9)]" />
            </motion.div>

            {/* Panel Satélite 3D (Inspector / Editor / Creador) */}
            <motion.section
              key="memory-satellite"
              data-orbital-no-drag="true"
              onWheel={(e) => e.stopPropagation()}
              initial={{
                opacity: 0,
                x: satelliteShiftX - 45,
                z: 10,
                rotateY: -18,
                scale: 0.92,
              }}
              animate={{
                opacity: 1,
                x: satelliteShiftX,
                z: 65,
                rotateY: satelliteRotateY,
                scale: 1,
              }}
              exit={{
                opacity: 0,
                x: satelliteShiftX - 35,
                z: 0,
                rotateY: -16,
                scale: 0.92,
              }}
              transition={{ type: 'spring', stiffness: 280, damping: 26 }}
              className="absolute z-30 w-[88vw] sm:w-[340px] lg:w-[375px] h-full rounded-xl holo-glass-3d orbital-card-focused p-4 flex flex-col gap-2.5 overflow-hidden"
            >
              <div className="flex items-center justify-between gap-2 border-b border-cyan-500/25 pb-2 shrink-0">
                <span className="font-display text-[11px] tracking-[0.2em] text-cyan-200 uppercase truncate">
                  {satelliteMode === 'create'
                    ? 'NUEVA MEMORIA'
                    : 'INSPECTOR // EDICIÓN'}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {satelliteMode === 'edit' && selectedFact ? (
                    <button
                      type="button"
                      onClick={() => togglePin(selectedFact)}
                      title={
                        isFactPinned(selectedFact)
                          ? 'Desfijar'
                          : 'Fijar arriba'
                      }
                      className={`p-1.5 rounded border transition-colors cursor-pointer ${
                        isFactPinned(selectedFact)
                          ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                          : 'border-cyan-500/25 text-slate-300 hover:text-cyan-200'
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
                      className={`p-1.5 rounded border transition-colors cursor-pointer ${
                        formPinned
                          ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                          : 'border-cyan-500/25 text-slate-300 hover:text-cyan-200'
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
                    className="p-1.5 rounded border border-cyan-500/25 text-slate-300 hover:text-cyan-100 hover:border-cyan-400/55 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <form
                onSubmit={handleSave}
                className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-y-auto pr-0.5"
              >
                <div className="grid grid-cols-[120px_1fr] gap-2">
                  <div className="flex flex-col gap-1">
                    <label className="font-mono-tech text-[9px] tracking-wider text-slate-400 uppercase">
                      Categoría
                    </label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value)}
                      className="rounded-lg border border-cyan-500/30 bg-slate-950/85 px-2 py-1.5 font-mono-tech text-[11px] text-slate-100 focus:outline-none focus:border-cyan-400"
                    >
                      {CATEGORY_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1 min-w-0">
                    <label className="font-mono-tech text-[9px] tracking-wider text-slate-400 uppercase">
                      Clave
                    </label>
                    <input
                      type="text"
                      value={formKey}
                      onChange={(e) => setFormKey(e.target.value)}
                      placeholder="ej. genesis_backend"
                      className="rounded-lg border border-cyan-500/30 bg-slate-950/85 px-2.5 py-1.5 font-mono-tech text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>

                {/* Rutas detectadas con copia en 1 clic */}
                {satellitePaths.length > 0 && (
                  <div className="space-y-1">
                    <span className="font-mono-tech text-[9px] tracking-wider text-cyan-300/80 uppercase">
                      Rutas detectadas
                    </span>
                    {satellitePaths.map((item) => {
                      const isCopied = copiedPath === item.path
                      return (
                        <div
                          key={item.path}
                          className="flex items-center justify-between gap-2 rounded-lg border border-cyan-500/25 bg-slate-950/90 px-2.5 py-1.5"
                        >
                          <div className="min-w-0">
                            <span className="inline-block font-mono-tech text-[8px] px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-200 uppercase mb-0.5">
                              {item.label}
                            </span>
                            <p className="font-mono-tech text-[10px] text-slate-200 break-all">
                              {item.path}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => void handleCopyPath(item.path, e)}
                            className="shrink-0 px-2 py-1 rounded border border-cyan-400/35 bg-cyan-500/15 text-cyan-100 hover:bg-cyan-500/25 font-mono-tech text-[10px] flex items-center gap-1 cursor-pointer"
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
                      )
                    })}
                  </div>
                )}

                <div className="flex-1 flex flex-col gap-1 min-h-[120px]">
                  <label className="font-mono-tech text-[9px] tracking-wider text-slate-400 uppercase">
                    Contenido completo
                  </label>
                  <textarea
                    value={formContent}
                    onChange={(e) => setFormContent(e.target.value)}
                    placeholder="Escribe el recuerdo, preferencias o rutas del proyecto..."
                    className="flex-1 min-h-[110px] resize-none rounded-lg border border-cyan-500/30 bg-slate-950/85 p-2.5 text-xs text-slate-100 leading-relaxed placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-cyan-500/20 shrink-0">
                  {satelliteMode === 'edit' && selectedFact ? (
                    <button
                      type="button"
                      disabled={deletingId === selectedFact.id}
                      onClick={() => void handleDeleteClick()}
                      className={`px-2.5 py-1.5 rounded-lg border font-mono-tech text-[10px] tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 ${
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
                    className="px-3.5 py-1.5 rounded-lg border border-cyan-400/60 bg-cyan-500/25 text-cyan-100 hover:bg-cyan-500/35 font-mono-tech text-[11px] tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSaving ? 'Guardando...' : 'Guardar'}</span>
                  </button>
                </div>
              </form>
            </motion.section>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}
