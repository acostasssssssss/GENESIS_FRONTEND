export type MemoryCategory =
  | 'identidad'
  | 'proyectos'
  | 'preferencias'
  | 'rutina'
  | 'general'
  | (string & {})

export interface MemoryFact {
  id: number | string
  category: string
  key: string
  content: string
  is_pinned?: boolean
  createdAt?: string
  updatedAt?: string
  updated_at?: string | null
}

export interface MemoryFactInput {
  category: string
  key: string
  content: string
  is_pinned?: boolean
}

export interface MemoryList {
  total: number
  facts: MemoryFact[]
}
