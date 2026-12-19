import type { LanguageCode } from '../language/config'
import type { Level } from '../vocabulary'
import type { WiktionaryEntry } from '../wiktionary'

export type DictionaryInstallErrorKind =
  | 'network'
  | 'quota'
  | 'invalid'
  | 'hash'
  | 'notfound'
export type DictionaryInstallPhase = 'idle' | 'checking' | 'downloading' | 'complete' | 'error'

export interface DictionaryInstallState {
  phase: DictionaryInstallPhase
  downloaded: number
  total: number
  completedChunks: number
  totalChunks: number
  version: string | null
  updating: boolean
  error: DictionaryInstallErrorKind | null
}

export interface DictionaryInstallStatus {
  installed: boolean
  version: string | null
  count: number
  bytes: number
  chunks: string[]
}

export interface DictionarySearchOptions {
  language?: LanguageCode
  query?: string
  letter?: string
  level?: Level
  limit?: number
  offset?: number
}

export interface DictionarySearchResult {
  entries: WiktionaryEntry[]
  total: number
}
