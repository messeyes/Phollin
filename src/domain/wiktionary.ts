import type { Language, Level, PartOfSpeech, PtOrigin } from './vocabulary'

export interface WiktionaryEntry {
  id: string
  language?: Language
  word: string
  normalized: string
  reading?: string
  romanization?: string
  glossaryEn?: string[]
  glossaryPt?: string[]
  ptOrigin?: PtOrigin
  partOfSpeech: PartOfSpeech
  gender?: string
  ipa?: string
  audio?: string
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

export interface DictionaryEntryRow extends WiktionaryEntry {
  searchKeys: string[]
}

export interface DictionaryKeyRow {
  key: string
  entryId: string
}

export interface DictionaryChunk {
  file: string
  count: number
  bytes: number
  sha256: string
}

export interface DictionaryManifest {
  version: string
  source: string
  license: string
  count: number
  slangCount: number
  chunks: DictionaryChunk[]
}

export interface WiktionaryIndex {
  generatedAt: string
  source: string
  license: string
  letters: string[]
  count: number
  slangCount: number
}
