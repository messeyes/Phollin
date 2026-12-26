import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useServices } from '../../app/useServices'
import {
  ACTIVE_LANGUAGE_KEY,
  DEFAULT_LANGUAGE,
  LANGUAGES,
  isLanguageCode,
  type LanguageCode,
} from '../../domain/language/config'
import {
  DEFAULT_LANGUAGE_PREFERENCES,
  LanguageContext,
  PREFERENCE_KEYS,
  type LanguagePreferences,
} from './useLanguage'

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { ports } = useServices()
  const storage = ports.language
  const [language, setLanguageState] = useState<LanguageCode>(DEFAULT_LANGUAGE)
  const [preferences, setPreferences] = useState<LanguagePreferences>(
    DEFAULT_LANGUAGE_PREFERENCES,
  )

  useEffect(() => {
    let active = true

    storage
      .migrateLegacyData()
      .catch(() => undefined)
      .then(() =>
        Promise.all([
          storage.getSetting(ACTIVE_LANGUAGE_KEY),
          storage.getAllSettings(),
        ]),
      )
      .then(([activeLanguage, rows]) => {
        if (!active) return
        if (isLanguageCode(activeLanguage)) {
          setLanguageState(activeLanguage)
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
        const gamification = byKey.get(PREFERENCE_KEYS.showGamification)
        if (typeof gamification === 'boolean') next.showGamification = gamification
        setPreferences(next)
      })
      .catch(() => undefined)

    return () => {
      active = false
    }
  }, [storage])

  const setLanguage = useCallback((next: LanguageCode) => {
    setLanguageState(next)
    void storage.setSetting(ACTIVE_LANGUAGE_KEY, next)
  }, [storage])

  const setPreference = useCallback(
    <K extends keyof LanguagePreferences>(key: K, value: LanguagePreferences[K]) => {
      setPreferences((current) => ({ ...current, [key]: value }))
      void storage.setSetting(PREFERENCE_KEYS[key], value)
    },
    [storage],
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
