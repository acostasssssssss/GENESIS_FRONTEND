import { useCallback, useEffect, useRef, useState } from 'react'
import type { MemoryFact, MemoryFactInput } from '../../domain/entities/memory'
import {
  deleteMemoryFact,
  getMemoryFacts,
  saveMemoryFact,
  setMemoryPinned,
} from '../../infrastructure/http/genesisApiClient'
import {
  clearPinnedMemoryKeys,
  matchesLegacyPinnedToken,
  readPinnedMemoryKeys,
} from '../../presentation/components/hud/memoryHelpers'

export interface UseGenesisMemoryResult {
  facts: MemoryFact[]
  total: number
  selectedCategory: string
  isLoading: boolean
  isSaving: boolean
  deletingId: number | string | null
  memoryError: string | null
  refreshFacts: () => Promise<void>
  saveFact: (input: MemoryFactInput) => Promise<boolean>
  togglePinFact: (fact: MemoryFact) => Promise<boolean>
  removeFact: (factId: number | string) => Promise<boolean>
  setSelectedCategory: (category: string) => void
}

export function useGenesisMemory(): UseGenesisMemoryResult {
  const [facts, setFacts] = useState<MemoryFact[]>([])
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const [isSaving, setIsSaving] = useState<boolean>(false)
  const [deletingId, setDeletingId] = useState<number | string | null>(null)
  const [memoryError, setMemoryError] = useState<string | null>(null)
  const hasMigratedLegacyPinsRef = useRef<boolean>(false)

  const refreshFacts = useCallback(async () => {
    setIsLoading(true)
    setMemoryError(null)
    try {
      const result = await getMemoryFacts()
      let nextFacts = result.facts

      // Migración única desde localStorage (genesis_pinned_memories) -> backend SQLite
      if (!hasMigratedLegacyPinsRef.current) {
        hasMigratedLegacyPinsRef.current = true
        const legacyTokens = readPinnedMemoryKeys()
        if (legacyTokens.length > 0) {
          const tokenSet = new Set(legacyTokens.map((t) => t.trim().toLowerCase()))
          const rawSet = new Set(legacyTokens)
          const mergedSet = new Set([...tokenSet, ...rawSet])
          const toMigrate = nextFacts.filter(
            (fact) => !Boolean(fact.is_pinned) && matchesLegacyPinnedToken(fact, mergedSet),
          )
          if (toMigrate.length > 0) {
            const settled = await Promise.allSettled(
              toMigrate.map((fact) => setMemoryPinned(fact.key, true)),
            )
            const updatedByKey = new Map<string, MemoryFact>()
            for (const res of settled) {
              if (res.status === 'fulfilled') {
                updatedByKey.set(res.value.key, res.value)
              }
            }
            if (updatedByKey.size > 0) {
              nextFacts = nextFacts.map((f) => updatedByKey.get(f.key) ?? f)
            }
          }
          clearPinnedMemoryKeys()
        }
      }

      setFacts(nextFacts)
    } catch (error: unknown) {
      const msg =
        error instanceof Error
          ? error.message
          : 'No se pudo cargar la memoria personal.'
      setMemoryError(msg)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshFacts()
  }, [refreshFacts])

  const saveFact = useCallback(async (input: MemoryFactInput): Promise<boolean> => {
    setIsSaving(true)
    setMemoryError(null)
    try {
      const saved = await saveMemoryFact(input)
      setFacts((prev) => {
        const idx = prev.findIndex(
          (item) => item.id === saved.id || item.key === saved.key,
        )
        if (idx >= 0) {
          const next = [...prev]
          next.splice(idx, 1)
          return [saved, ...next]
        }
        return [saved, ...prev]
      })
      return true
    } catch (error: unknown) {
      const msg =
        error instanceof Error
          ? error.message
          : 'No se pudo guardar el recuerdo.'
      setMemoryError(msg)
      return false
    } finally {
      setIsSaving(false)
    }
  }, [])

  const togglePinFact = useCallback(async (fact: MemoryFact): Promise<boolean> => {
    const previousPinned = Boolean(fact.is_pinned)
    const nextPinned = !previousPinned
    setMemoryError(null)

    // Actualización optimista inmediata en UI
    setFacts((prev) =>
      prev.map((item) =>
        item.id === fact.id || item.key === fact.key
          ? { ...item, is_pinned: nextPinned }
          : item,
      ),
    )

    try {
      const updated = await setMemoryPinned(fact.key, nextPinned)
      setFacts((prev) =>
        prev.map((item) =>
          item.id === updated.id || item.key === updated.key ? updated : item,
        ),
      )
      return true
    } catch (error: unknown) {
      // Revertir si el servidor devolvió error
      setFacts((prev) =>
        prev.map((item) =>
          item.id === fact.id || item.key === fact.key
            ? { ...item, is_pinned: previousPinned }
            : item,
        ),
      )
      const msg =
        error instanceof Error
          ? error.message
          : 'No se pudo actualizar el fijado del recuerdo.'
      setMemoryError(msg)
      return false
    }
  }, [])

  const removeFact = useCallback(
    async (factId: number | string): Promise<boolean> => {
      setDeletingId(factId)
      setMemoryError(null)
      try {
        await deleteMemoryFact(factId)
        setFacts((prev) => prev.filter((item) => item.id !== factId))
        return true
      } catch (error: unknown) {
        const msg =
          error instanceof Error
            ? error.message
            : 'No se pudo eliminar el recuerdo.'
        setMemoryError(msg)
        return false
      } finally {
        setDeletingId(null)
      }
    },
    [],
  )

  return {
    facts,
    total: facts.length,
    selectedCategory,
    isLoading,
    isSaving,
    deletingId,
    memoryError,
    refreshFacts,
    saveFact,
    togglePinFact,
    removeFact,
    setSelectedCategory,
  }
}
