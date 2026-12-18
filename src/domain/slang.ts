import type { Language } from './vocabulary'

export interface SlangEntry {
  id: string
  language?: Language
  expression: string
  meaning: string
  example?: string
  reading?: string
}
