export type LanguageCode = 'fr' | 'en' | 'ja'
export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'
export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1'
export type LanguageLevel = CefrLevel | JlptLevel
export type TranslationLanguage = 'pt' | 'en'

export interface LanguageConfig {
  id: LanguageCode
  namePt: string
  nativeName: string
  shortLabel: string
  bcp47: string
  levels: readonly LanguageLevel[]
  levelNote?: string
  translationLanguages: readonly TranslationLanguage[]
  defaultTranslationLanguage: TranslationLanguage
  supportsReading: boolean
  supportsRomanization: boolean
  dictionaryDir: string
}

const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
const JLPT_LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'] as const

export const LANGUAGES: Record<LanguageCode, LanguageConfig> = {
  fr: {
    id: 'fr',
    namePt: 'Francês',
    nativeName: 'Français',
    shortLabel: 'FR',
    bcp47: 'fr-FR',
    levels: CEFR_LEVELS,
    translationLanguages: ['pt'],
    defaultTranslationLanguage: 'pt',
    supportsReading: false,
    supportsRomanization: false,
    dictionaryDir: 'fr',
  },
  en: {
    id: 'en',
    namePt: 'Inglês',
    nativeName: 'English',
    shortLabel: 'EN',
    bcp47: 'en-US',
    levels: CEFR_LEVELS,
    translationLanguages: ['pt', 'en'],
    defaultTranslationLanguage: 'pt',
    supportsReading: false,
    supportsRomanization: false,
    dictionaryDir: 'en',
  },
  ja: {
    id: 'ja',
    namePt: 'Japonês',
    nativeName: '日本語',
    shortLabel: 'JA',
    bcp47: 'ja-JP',
    levels: JLPT_LEVELS,
    levelNote: 'Níveis JLPT são estimativas baseadas em listas públicas.',
    translationLanguages: ['pt', 'en'],
    defaultTranslationLanguage: 'pt',
    supportsReading: true,
    supportsRomanization: true,
    dictionaryDir: 'ja',
  },
}

export const LANGUAGE_LIST: readonly LanguageConfig[] = [
  LANGUAGES.fr,
  LANGUAGES.en,
  LANGUAGES.ja,
]

export const DEFAULT_LANGUAGE: LanguageCode = 'fr'
export const ACTIVE_LANGUAGE_KEY = 'activeLanguage'

export function isLanguageCode(value: unknown): value is LanguageCode {
  return value === 'fr' || value === 'en' || value === 'ja'
}

export function languageLabel(config: LanguageConfig): string {
  return `${config.shortLabel} · ${config.nativeName}`
}

export function languageKey(language: LanguageCode, key: string): string {
  return `phollin:${language}:${key}`
}
