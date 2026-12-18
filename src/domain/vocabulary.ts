export type Language = 'fr' | 'en' | 'ja'
export type TranslationLanguage = 'pt' | 'en'
export type PtOrigin = 'humana' | 'automatica'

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
  'NUM',
  'OTHER',
] as const

export type PartOfSpeech = (typeof PARTS_OF_SPEECH)[number]

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
export const JLPT_LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'] as const

export const PERSONAL_LEVEL = 'PERSONAL' as const

export const ALL_LEVELS = [...LEVELS, PERSONAL_LEVEL] as const

export type CefrLevel = (typeof LEVELS)[number]
export type JlptLevel = (typeof JLPT_LEVELS)[number]
export type LanguageLevel = CefrLevel | JlptLevel
export type Level = LanguageLevel | typeof PERSONAL_LEVEL

export const UNLEVELED_LEVEL = 'UNLEVELED' as const

export type VocabularyLevel = Level | typeof UNLEVELED_LEVEL

export const PERSONAL_THEME = 'personalizado'

export type Gender = 'masculine' | 'feminine'

export const REGISTERS = ['neutral', 'informal', 'slang'] as const

export type Register = (typeof REGISTERS)[number]

export interface VocabularyItem {
  id: string
  language: Language
  lemma: string
  partOfSpeech: PartOfSpeech
  article?: string
  gender?: Gender
  ipa?: string
  translations: string[]
  example?: string
  exampleTranslation?: string
  register: Register
  region?: string
  level: VocabularyLevel
  theme: string
  source: string
  reading?: string
  romanization?: string
  translationLanguage?: TranslationLanguage
  ptOrigin?: PtOrigin
}
