import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { db } from '../../infrastructure/storage/db'
import { migrateLegacyLanguageData } from '../../infrastructure/storage/migrate'
import {
  ACTIVE_LANGUAGE_KEY,
  DEFAULT_LANGUAGE,
  LANGUAGES,
  isLanguageCode,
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
}

const DEFAULT_LANGUAGE_PREFERENCES: LanguagePreferences = {
  translationLanguage: 'pt',
  voiceSpeed: 1,
  englishVoice: 'en-US',
  showRomaji: true,
  showFurigana: true,
}

const PREFERENCE_KEYS: Record<keyof LanguagePreferences, string> = {
  translationLanguage: 'translationLanguage',
  voiceSpeed: 'voiceSpeed',
  englishVoice: 'englishVoice',
  showRomaji: 'showRomaji',
  showFurigana: 'showFurigana',
}

interface LanguageContextValue {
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

const LanguageContext = createContext<LanguageContextValue>(defaultValue)

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(DEFAULT_LANGUAGE)
  const [preferences, setPreferences] = useState<LanguagePreferences>(
    DEFAULT_LANGUAGE_PREFERENCES,
  )

  useEffect(() => {
    let active = true

    migrateLegacyLanguageData()
      .catch(() => undefined)
      .then(() => Promise.all([db.settings.get(ACTIVE_LANGUAGE_KEY), db.settings.toArray()]))
      .then(([languageRow, rows]) => {
        if (!active) return
        if (languageRow && isLanguageCode(languageRow.value)) {
          setLanguageState(languageRow.value)
        }
        const byKey = new Map(rows.map((row) => [row.key, row.value]))
        const next: LanguagePreferences = { ...DEFAULT_LANGUAGE_PREFERENCES }
        const translation = byKey.get(PREFERENCE_KEYS.translationLanguage)
        if (translation === 'pt' || translation === 'en') next.translationLanguage = translation
        const speed = byKey.get(PREFERENCE_KEYS.voiceSpeed)
        if (speed === 0.75 || speed === 1) next.voiceSpeed = speed
        const english = byKey.get(PREFERENCE_KEYS.englishVoice)
        if (english === 'en-US' || english === 'en-GB') next.englishVoice = english
        const romaji = byKey.get(PREFERENCE_KEYS.showRomaji)
        if (typeof romaji === 'boolean') next.showRomaji = romaji
        const furigana = byKey.get(PREFERENCE_KEYS.showFurigana)
        if (typeof furigana === 'boolean') next.showFurigana = furigana
        setPreferences(next)
      })
      .catch(() => undefined)

    return () => {
      active = false
    }
  }, [])

  const setLanguage = useCallback((next: LanguageCode) => {
    setLanguageState(next)
    void db.settings.put({ key: ACTIVE_LANGUAGE_KEY, value: next })
  }, [])

  const setPreference = useCallback(
    <K extends keyof LanguagePreferences>(key: K, value: LanguagePreferences[K]) => {
      setPreferences((current) => ({ ...current, [key]: value }))
      void db.settings.put({ key: PREFERENCE_KEYS[key], value })
    },
    [],
  )

  const value = useMemo(
    () => ({
      language,
      config: LANGUAGES[language],
      setLanguage,
      preferences,
      setPreference,
    }),
    [language, setLanguage, preferences, setPreference],
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext)
}
