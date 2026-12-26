import { createContext, useContext } from 'react'
import {
  DEFAULT_LANGUAGE,
  LANGUAGES,
  type LanguageCode,
  type LanguageConfig,
  type TranslationLanguage,
} from '../../domain/language/config'

type VoiceSpeed = 0.75 | 1
type EnglishVoice = 'en-US' | 'en-GB'

export interface LanguagePreferences {
  translationLanguage: TranslationLanguage
  voiceSpeed: VoiceSpeed
  englishVoice: EnglishVoice
  showRomaji: boolean
  showFurigana: boolean
  showGamification: boolean
}

export const DEFAULT_LANGUAGE_PREFERENCES: LanguagePreferences = {
  translationLanguage: 'pt',
  voiceSpeed: 1,
  englishVoice: 'en-US',
  showRomaji: true,
  showFurigana: true,
  showGamification: true,
}

export const PREFERENCE_KEYS: Record<keyof LanguagePreferences, string> = {
  translationLanguage: 'translationLanguage',
  voiceSpeed: 'voiceSpeed',
  englishVoice: 'englishVoice',
  showRomaji: 'showRomaji',
  showFurigana: 'showFurigana',
  showGamification: 'showGamification',
}

export interface LanguageContextValue {
  language: LanguageCode
  config: LanguageConfig
  setLanguage: (language: LanguageCode) => void
  preferences: LanguagePreferences
  setPreference: <K extends keyof LanguagePreferences>(
    key: K,
    value: LanguagePreferences[K],
  ) => void
}

const defaultValue: LanguageContextValue = {
  language: DEFAULT_LANGUAGE,
  config: LANGUAGES[DEFAULT_LANGUAGE],
  setLanguage: () => undefined,
  preferences: DEFAULT_LANGUAGE_PREFERENCES,
  setPreference: () => undefined,
}

export const LanguageContext = createContext<LanguageContextValue>(defaultValue)

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext)
}
