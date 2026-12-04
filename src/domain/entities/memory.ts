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
  createdAt?: string
  updatedAt?: string
}

export interface MemoryFactInput {
  category: string
  key: string
  content: string
}

export interface MemoryList {
  total: number
  facts: MemoryFact[]
}
