import { useEffect, useRef, useState } from 'react'
import { useServices } from '../../app/ServicesContext'
import {
  DEFAULT_FLASHCARD_PREFERENCES,
  type FlashcardPreferences,
} from '../../domain/study/preferences'
import { useDictionaryStatus } from '../hooks/useDictionaryStatus'
import { useProgress } from '../hooks/useProgress'
import { formatDictionarySize } from '../hooks/useDictionaryInstall'
import { todayLocal } from '../../domain/dates'
import type { ReviewRating } from '../../domain/review'
import type { TranslationLanguage, VocabularyItem } from '../../domain/vocabulary'
import { messages } from '../i18n'
import { useLanguage } from '../language/LanguageContext'
import type { LanguageCode } from '../../domain/language/config'
import { useLanguageVoice } from '../study/useFrenchVoice'
import { FlashcardReview } from './FlashcardReview'

const text = messages.flashcards

interface ActiveSession {
  items: VocabularyItem[]
  index: number
  flipped: boolean
  language: LanguageCode
  level: FlashcardPreferences['level']
}

async function makeSession(
  services: ReturnType<typeof useServices>,
  preferences: FlashcardPreferences,
  language: LanguageCode,
  translationLanguage: TranslationLanguage,
): Promise<ActiveSession> {
  const { selected } = await services.study.startStudySession({
    language,
    level: preferences.level,
    translationLanguage,
    size: preferences.perSession,
  })
  return {
    items: selected,
    index: 0,
    flipped: false,
    language,
    level: preferences.level,
  }
}

export function FlashcardsScreen() {
  const services = useServices()
  const { language, config, preferences: appPreferences } = useLanguage()
  const dictionary = useDictionaryStatus(language)
  const { ready: progressReady, record } = useProgress()
  const voice = useLanguageVoice(language)
  const [preferences, setPreferences] = useState<FlashcardPreferences>(
    DEFAULT_FLASHCARD_PREFERENCES,
  )
  const [session, setSession] = useState<ActiveSession | null>(null)
  const sessionToken = useRef(0)
  const [estimatedSize, setEstimatedSize] = useState<number | null>(null)
  const translationLanguage: TranslationLanguage =
    language === 'fr' ? 'pt' : appPreferences.translationLanguage

  useEffect(() => {
    if (dictionary.installed || !dictionary.ready) return
    let active = true
    services.dictionary.estimateSize(language)
      .then((bytes) => {
        if (active) setEstimatedSize(bytes)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [dictionary.installed, dictionary.ready, language, services])

  const loadSession = (prefs: FlashcardPreferences) => {
    const token = ++sessionToken.current
    setSession(null)
    void makeSession(services, prefs, language, translationLanguage).then((next) => {
      if (token === sessionToken.current) setSession(next)
    })
  }

  useEffect(() => {
    if (!progressReady || !dictionary.ready) return
    sessionToken.current += 1
    setSession(null)
    if (!dictionary.installed) return

    let active = true
    services.preferences.loadFlashcardPreferences(language).then(async (saved) => {
      if (!active) return
      setPreferences(saved)
      const token = ++sessionToken.current
      const next = await makeSession(services, saved, language, translationLanguage)
      if (active && token === sessionToken.current) setSession(next)
    })

    return () => {
      active = false
    }
  }, [progressReady, dictionary.ready, dictionary.installed, language, translationLanguage, services])

  function changeLevel(level: FlashcardPreferences['level']) {
    const next = { ...preferences, level }
    setPreferences(next)
    void services.preferences.saveFlashcardPreferences(next, language)
    loadSession(next)
  }

  function restart() {
    loadSession(preferences)
  }

  function rate(rating: Extract<ReviewRating, 'again' | 'good'>) {
    if (!session) return
    const item = session.items[session.index]
    if (!item || !session.flipped) return

    record(item.id, rating, todayLocal(), language)
    setSession({
      ...session,
      index: session.index + 1,
      flipped: false,
    })
  }

  if (!progressReady || !dictionary.ready || !dictionary.installed || !session) {
    return (
      <section className="page">
        <header className="page-header">
          <h1>{messages.pages.flashcards.title}</h1>
          <p>{messages.pages.flashcards.description}</p>
        </header>
        {dictionary.ready && !dictionary.installed ? (
          <div className="panel placeholder-panel">
            <p>{messages.dictionary.needForStudy(config.namePt)}</p>
            {estimatedSize !== null ? (
              <p className="muted small">
                {messages.dictionary.estimatedSize(formatDictionarySize(estimatedSize))}
              </p>
            ) : null}
            <button
              type="button"
              className="primary"
              onClick={() => void dictionary.install()}
            >
              {messages.dictionary.installDictionary}
            </button>
          </div>
        ) : (
          <div className="panel placeholder-panel">{text.loading}</div>
        )}
      </section>
    )
  }

  const currentItem = session.items[session.index]

  return (
    <section className="page">
      <header className="page-header">
        <h1>{messages.pages.flashcards.title}</h1>
        <p>{messages.pages.flashcards.description}</p>
      </header>

      <section className="panel flashcard-settings" aria-labelledby="flashcard-level">
        <label className="filter-field" htmlFor="flashcard-level">
          {text.level}
          <select
            id="flashcard-level"
            value={preferences.level}
            onChange={(event) =>
              changeLevel(event.target.value as FlashcardPreferences['level'])
            }
          >
            <option value="ALL">{text.allLevels}</option>
            {config.levels.map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </select>
        </label>
        {config.levelNote ? <p className="muted small">{config.levelNote}</p> : null}
      </section>

      <FlashcardReview
        items={session.items}
        index={session.index}
        currentItem={currentItem}
        flipped={session.flipped}
        config={config}
        translationLanguage={translationLanguage}
        voice={voice}
        onFlip={() => setSession({ ...session, flipped: !session.flipped })}
        onRestart={restart}
        onRate={rate}
      />
    </section>
  )
}
