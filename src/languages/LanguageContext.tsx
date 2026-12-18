import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { db } from '../data/db'
import { migrateLegacyLanguageData } from './migrate'
import {
  ACTIVE_LANGUAGE_KEY,
  DEFAULT_LANGUAGE,
  LANGUAGES,
  isLanguageCode,
  type LanguageCode,
  type LanguageConfig,
} from './config'

interface LanguageContextValue {
  language: LanguageCode
  config: LanguageConfig
  setLanguage: (language: LanguageCode) => void
}

const defaultValue: LanguageContextValue = {
  language: DEFAULT_LANGUAGE,
  config: LANGUAGES[DEFAULT_LANGUAGE],
  setLanguage: () => undefined,
}

const LanguageContext = createContext<LanguageContextValue>(defaultValue)

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(DEFAULT_LANGUAGE)

  useEffect(() => {
    let active = true

    migrateLegacyLanguageData()
      .catch(() => undefined)
      .then(() => db.settings.get(ACTIVE_LANGUAGE_KEY))
      .then((row) => {
        if (active && row && isLanguageCode(row.value)) setLanguageState(row.value)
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

  const value = useMemo(
    () => ({ language, config: LANGUAGES[language], setLanguage }),
    [language, setLanguage],
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext)
}
