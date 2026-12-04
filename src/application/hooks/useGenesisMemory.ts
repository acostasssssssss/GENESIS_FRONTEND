import { useCallback, useEffect, useState } from 'react'
import type { MemoryFact, MemoryFactInput } from '../../domain/entities/memory'
import {
  deleteMemoryFact,
  getMemoryFacts,
  saveMemoryFact,
} from '../../infrastructure/http/genesisApiClient'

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

  const refreshFacts = useCallback(async () => {
    setIsLoading(true)
    setMemoryError(null)
    try {
      const result = await getMemoryFacts()
      setFacts(result.facts)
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
    removeFact,
    setSelectedCategory,
  }
}
