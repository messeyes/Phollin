import type { Level, PartOfSpeech } from './vocabulary'

export interface WiktionaryEntry {
  id: string
  word: string
  normalized: string
  partOfSpeech: PartOfSpeech
  gender?: string
  ipa?: string
  translation?: string
  translations: string[]
  definition?: string
  meanings: string[]
  example?: string
  exampleTranslation?: string
  tags: string[]
  forms: string[]
  level?: Level
  categories?: string[]
  synonyms?: string[]
  antonyms?: string[]
  etymology?: string[]
}

export interface WiktionaryIndex {
  generatedAt: string
  source: string
  license: string
  letters: string[]
  count: number
  slangCount: number
}
