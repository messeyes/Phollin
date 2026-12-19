import {
  JLPT_LEVELS,
  LEVELS,
  type LanguageLevel,
  type TranslationLanguage,
} from '../vocabulary'

export type LanguageCode = 'fr' | 'en' | 'ja'
export type { LanguageLevel, TranslationLanguage }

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

export const LANGUAGES: Record<LanguageCode, LanguageConfig> = {
  fr: {
    id: 'fr',
    namePt: 'Francês',
    nativeName: 'Français',
    shortLabel: 'FR',
    bcp47: 'fr-FR',
    levels: LEVELS,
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
    levels: LEVELS,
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
