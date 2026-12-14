import type { PartOfSpeech } from './vocabulary'

export interface WiktionaryEntry {
  word: string
  normalized: string
  partOfSpeech: PartOfSpeech
  gender?: string
  ipa?: string
  translation?: string
  definition?: string
  meanings: string[]
  example?: string
  exampleTranslation?: string
  tags: string[]
  forms: string[]
}

export interface WiktionaryIndex {
  generatedAt: string
  source: string
  license: string
  letters: string[]
  count: number
  slangCount: number
}
