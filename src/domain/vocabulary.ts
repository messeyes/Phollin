export type Language = 'fr'

export const PARTS_OF_SPEECH = [
  'NOUN',
  'VERB',
  'ADJ',
  'ADV',
  'PRON',
  'DET',
  'PREP',
  'CONJ',
  'INTJ',
] as const

export type PartOfSpeech = (typeof PARTS_OF_SPEECH)[number]

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const

export type Level = (typeof LEVELS)[number]

export type Gender = 'masculine' | 'feminine'

export interface VocabularyItem {
  id: string
  language: Language
  lemma: string
  partOfSpeech: PartOfSpeech
  article?: string
  gender?: Gender
  ipa?: string
  translation: string
  example?: string
  exampleTranslation?: string
  level: Level
  theme: string
  source: string
}
