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

function inferPathLabel(path: string, surroundingText: string): ParsedMemoryPath['label'] {
  const combined = `${path} ${surroundingText}`.toLowerCase()
  if (combined.includes('backend') || combined.includes('api')) return 'BACKEND'
  if (combined.includes('frontend') || combined.includes('web')) return 'FRONTEND'
  if (combined.includes('mobile') || combined.includes('android') || combined.includes('ios')) {
    return 'MOBILE'
  }
  return 'RUTA'
}

/**
 * Extrae rutas locales (Windows C:\... o POSIX /...) presentes en el contenido de una memoria.
 */
export function extractMemoryPaths(content: string): ParsedMemoryPath[] {
  if (!content) return []
  const found: ParsedMemoryPath[] = []
  const seen = new Set<string>()

  const addPath = (rawPath: string, context: string) => {
    const cleaned = rawPath.replace(/[.,;:]+$/, '').trim()
    if (cleaned.length < 4) return
    const key = cleaned.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    found.push({
      label: inferPathLabel(cleaned, context),
      path: cleaned,
    })
  }

  for (const line of content.split(/\r?\n/)) {
    for (const m of line.matchAll(WIN_PATH_RE)) {
      if (m[0]) addPath(m[0], line)
    }
    for (const m of line.matchAll(POSIX_PATH_RE)) {
      if (m[1]) addPath(m[1], line)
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
