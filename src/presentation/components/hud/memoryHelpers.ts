import type { MemoryFact } from '../../../domain/entities/memory'

export const PINNED_MEMORIES_STORAGE_KEY = 'genesis_pinned_memories'

export interface ParsedMemoryPath {
  label: 'BACKEND' | 'FRONTEND' | 'MOBILE' | 'RUTA'
  path: string
}

export interface ProjectMemoryGroup {
  groupKey: string
  displayName: string
  facts: MemoryFact[]
}

const WIN_PATH_RE = /[A-Za-z]:\\[^\s"'`<>|,;)\]]+/g
const POSIX_PATH_RE = /(?:^|[\s:(])(\/(?:Users|home|var|opt|srv|mnt|etc|app|workspace|projects)[^\s"'`<>|,;)\]]+)/g

function getPathTail(path: string, segments = 2): string {
  const parts = path.split(/[\\/]+/).filter(Boolean)
  return parts.slice(-segments).join(' ').toLowerCase()
}

function inferPathLabel(
  path: string,
  immediatePrefix: string,
): ParsedMemoryPath['label'] {
  const tail = getPathTail(path, 2)
  const lastSegment = getPathTail(path, 1)
  const prefix = immediatePrefix.toLowerCase()
  const localScope = `${prefix} ${tail}`

  if (/\b(mobile|android|ios|expo|flutter)\b|mobile/.test(localScope)) {
    return 'MOBILE'
  }
  if (/\b(frontend|front|web|client|ui)\b|frontend/.test(localScope)) {
    return 'FRONTEND'
  }
  if (/\b(backend|back|server)\b|backend/.test(localScope)) {
    return 'BACKEND'
  }
  if (/\bapi\b/.test(`${prefix} ${lastSegment}`)) {
    return 'BACKEND'
  }
  return 'RUTA'
}

export function getPathBadgeClasses(label: ParsedMemoryPath['label']): string {
  switch (label) {
    case 'BACKEND':
      return 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
    case 'FRONTEND':
      return 'bg-violet-500/20 text-violet-200 border border-violet-400/40'
    case 'MOBILE':
      return 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
    default:
      return 'bg-slate-500/20 text-slate-300 border border-slate-400/35'
  }
}

/**
 * Extrae rutas locales (Windows C:\... o POSIX /...) presentes en el contenido de una memoria.
 * Evalúa únicamente el prefijo inmediato anterior a cada ruta y los segmentos finales de la propia ruta
 * para etiquetar con precisión BACKEND / FRONTEND / MOBILE / RUTA incluso con múltiples rutas en una línea.
 */
export function extractMemoryPaths(content: string): ParsedMemoryPath[] {
  if (!content) return []
  const found: ParsedMemoryPath[] = []
  const seen = new Set<string>()

  const addPath = (rawPath: string, immediatePrefix: string) => {
    const cleaned = rawPath.replace(/[.,;:]+$/, '').trim()
    if (cleaned.length < 4) return
    const key = cleaned.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    found.push({
      label: inferPathLabel(cleaned, immediatePrefix),
      path: cleaned,
    })
  }

  for (const line of content.split(/\r?\n/)) {
    const matches: Array<{ start: number; end: number; rawPath: string }> = []

    for (const m of line.matchAll(WIN_PATH_RE)) {
      if (m[0] && typeof m.index === 'number') {
        matches.push({
          start: m.index,
          end: m.index + m[0].length,
          rawPath: m[0],
        })
      }
    }

    for (const m of line.matchAll(POSIX_PATH_RE)) {
      if (m[1] && typeof m.index === 'number') {
        const innerOffset = m[0].indexOf(m[1])
        const start = m.index + Math.max(0, innerOffset)
        matches.push({
          start,
          end: start + m[1].length,
          rawPath: m[1],
        })
      }
    }

    matches.sort((a, b) => a.start - b.start)

    let cursor = 0
    for (const item of matches) {
      const sliceStart = Math.max(cursor, item.start - 48)
      const immediatePrefix = line.slice(sliceStart, item.start).trim()
      addPath(item.rawPath, immediatePrefix)
      cursor = Math.max(cursor, item.end)
    }
  }

  return found
}

export function readPinnedMemoryKeys(): string[] {
  try {
    const raw = localStorage.getItem(PINNED_MEMORIES_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((v): v is string => typeof v === 'string')
  } catch {
    return []
  }
}

export function clearPinnedMemoryKeys(): void {
  try {
    localStorage.removeItem(PINNED_MEMORIES_STORAGE_KEY)
  } catch {
    // Ignorar errores de almacenamiento
  }
}

export function getFactPinToken(fact: MemoryFact): string {
  return `${fact.id}:${fact.key.toLowerCase()}`
}

export function matchesLegacyPinnedToken(
  fact: MemoryFact,
  legacyTokens: Set<string>,
): boolean {
  return (
    legacyTokens.has(getFactPinToken(fact)) ||
    legacyTokens.has(String(fact.id)) ||
    legacyTokens.has(fact.key.toLowerCase())
  )
}

export function isFactPinned(fact: MemoryFact): boolean {
  return Boolean(fact.is_pinned)
}

function extractProjectPrefix(key: string): string | null {
  const clean = key
    .toLowerCase()
    .replace(/^proyecto_/, '')
    .trim()
  if (!clean) return null
  const parts = clean.split(/[_-]+/).filter(Boolean)
  if (parts.length < 2) return null
  const prefix = parts[0]
  if (prefix.length < 3) return null
  return prefix
}

function toTitleCase(slug: string): string {
  return slug
    .split(/[_-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

/**
 * Agrupa recuerdos que comparten prefijo de proyecto (ej. genesis_*, creditrack_*)
 * cuando hay 2 o más recuerdos con el mismo prefijo.
 */
export function groupProjectMemories(facts: MemoryFact[]): {
  groups: ProjectMemoryGroup[]
  ungrouped: MemoryFact[]
} {
  const byPrefix = new Map<string, MemoryFact[]>()
  const noPrefix: MemoryFact[] = []

  for (const fact of facts) {
    const prefix = extractProjectPrefix(fact.key)
    if (!prefix) {
      noPrefix.push(fact)
      continue
    }
    const list = byPrefix.get(prefix)
    if (list) {
      list.push(fact)
    } else {
      byPrefix.set(prefix, [fact])
    }
  }

  const groups: ProjectMemoryGroup[] = []
  const ungrouped: MemoryFact[] = [...noPrefix]

  for (const [prefix, items] of byPrefix.entries()) {
    if (items.length >= 2) {
      groups.push({
        groupKey: prefix,
        displayName: toTitleCase(prefix),
        facts: items,
      })
    } else {
      ungrouped.push(...items)
    }
  }

  groups.sort((a, b) => a.displayName.localeCompare(b.displayName))
  return { groups, ungrouped }
}
