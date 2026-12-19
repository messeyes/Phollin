import { useEffect, useRef, useState } from 'react'
import { Check, RotateCw } from 'lucide-react'
import {
  DEFAULT_FLASHCARD_PREFERENCES,
  loadFlashcardPreferences,
  saveFlashcardPreferences,
} from '../infrastructure/storage/flashcard-preferences'
import type { FlashcardPreferences } from '../infrastructure/storage/flashcard-preferences'
import { estimateDictionarySize } from '../infrastructure/storage/dictionary-store'
import { logReview } from '../infrastructure/storage/review-events'
import { buildFreshWords } from '../infrastructure/storage/seen-words'
import { useDictionaryStatus } from '../presentation/hooks/useDictionaryStatus'
import { useProgress } from '../presentation/hooks/useProgress'
import { vocabularyService } from '../infrastructure/storage/vocabulary-service'
import { formatDictionarySize } from '../presentation/hooks/useDictionaryInstall'
import { todayLocal } from '../domain/dates'
import type { ReviewRating } from '../domain/review'
import type { TranslationLanguage, VocabularyItem } from '../domain/vocabulary'
import { messages } from '../i18n'
import { useLanguage } from '../presentation/language/LanguageContext'
import type { LanguageCode } from '../domain/language/config'
import { TargetText } from '../study/LanguageText'
import { speechText, targetText, translationText } from '../domain/study/session'
import { SpeakButton } from '../study/SpeakButton'
import { useLanguageVoice } from '../study/useFrenchVoice'

const text = messages.flashcards

interface ActiveSession {
  items: VocabularyItem[]
  index: number
  flipped: boolean
  language: LanguageCode
  level: FlashcardPreferences['level']
}

async function makeSession(
  preferences: FlashcardPreferences,
  language: LanguageCode,
  translationLanguage: TranslationLanguage,
): Promise<ActiveSession> {
  const pool = await vocabularyService.getStudyWords(
    language,
    preferences.level,
    translationLanguage,
  )
  const items = await buildFreshWords(
    'flashcards',
    preferences.level,
    pool,
    preferences.perSession,
    Date.now(),
    Math.random,
    language,
  )
  return {
    items,
    index: 0,
    flipped: false,
    language,
    level: preferences.level,
  }
}

export function FlashcardsScreen() {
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
    estimateDictionarySize(language)
      .then((bytes) => {
        if (active) setEstimatedSize(bytes)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [dictionary.installed, dictionary.ready, language])

  const loadSession = (prefs: FlashcardPreferences) => {
    const token = ++sessionToken.current
    setSession(null)
    void makeSession(prefs, language, translationLanguage).then((next) => {
      if (token === sessionToken.current) setSession(next)
    })
  }

  useEffect(() => {
    if (!progressReady || !dictionary.ready) return
    sessionToken.current += 1
    setSession(null)
    if (!dictionary.installed) return

    let active = true
    loadFlashcardPreferences(language).then(async (saved) => {
      if (!active) return
      setPreferences(saved)
      const token = ++sessionToken.current
      const next = await makeSession(saved, language, translationLanguage)
      if (active && token === sessionToken.current) setSession(next)
    })

    return () => {
      active = false
    }
  }, [progressReady, dictionary.ready, dictionary.installed, language, translationLanguage])

  function changeLevel(level: FlashcardPreferences['level']) {
    const next = { ...preferences, level }
    setPreferences(next)
    void saveFlashcardPreferences(next, language)
    loadSession(next)
  }

  function restart() {
    loadSession(preferences)
  }

  function rate(rating: Extract<ReviewRating, 'again' | 'good'>) {
    if (!session) return
    const item = session.items[session.index]
    if (!item || !session.flipped) return

    record(item.id, rating, todayLocal())
    void logReview(item.id, rating, new Date(), language)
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

      <section className="panel review-panel" aria-labelledby="review-title">
        <header className="review-head">
          <h2 id="review-title">{text.reviewTitle}</h2>
          {session.items.length > 0 && session.index < session.items.length ? (
            <span className="review-counter">
              {text.progress(session.index + 1, session.items.length)}
            </span>
          ) : null}
        </header>

        {session.items.length === 0 ? (
          <div className="review-finished">
            <p className="review-finished-title">{text.emptyLevel}</p>
          </div>
        ) : !currentItem ? (
          <div className="review-finished">
            <Check size={28} aria-hidden="true" />
            <p className="review-finished-title">{text.finished}</p>
            <p className="review-hint">{text.finishedHint}</p>
            <button
              type="button"
              className="button button-primary"
              onClick={restart}
            >
              {text.restart}
            </button>
          </div>
        ) : (
          <>
            <div className="review-progress" aria-hidden="true">
              <span
                style={{ width: `${(session.index / session.items.length) * 100}%` }}
              />
            </div>

            <button
              type="button"
              className={`flashcard${session.flipped ? ' is-flipped' : ''}`}
              onClick={() => setSession({ ...session, flipped: !session.flipped })}
              aria-label={session.flipped ? translationText(currentItem) : targetText(currentItem)}
            >
              <span className="flashcard-language">
                {config.shortLabel} · {config.namePt}
              </span>
              <span className="flashcard-word">
                <TargetText item={currentItem} />
              </span>
              {session.flipped ? (
                <span
                  className="flashcard-back"
                  lang={currentItem.translationLanguage ?? translationLanguage}
                >
                  <span className="flashcard-translation">
                    {translationText(currentItem)}
                  </span>
                  {currentItem.ptOrigin === 'automatica' &&
                  (currentItem.translationLanguage ?? 'pt') === 'pt' ? (
                    <span className="translation-origin">
                      {messages.dictionary.automaticTranslation}
                    </span>
                  ) : null}
                  {currentItem.example ? (
                    <>
                      <span className="flashcard-example">{currentItem.example}</span>
                      <span className="flashcard-example-translation">
                        {currentItem.exampleTranslation}
                      </span>
                    </>
                  ) : null}
                </span>
              ) : (
                <span className="flashcard-hint">
                  <RotateCw size={16} aria-hidden="true" />
                  {text.flip}
                </span>
              )}
            </button>

            <div className="flashcard-tools">
              <SpeakButton
                voice={voice}
                text={speechText(currentItem)}
                label={text.audio}
                showWarning
              />
            </div>

            <div className="rating-buttons">
              <button
                type="button"
                className="button rating-again"
                disabled={!session.flipped}
                onClick={() => rate('again')}
              >
                <RotateCw size={18} aria-hidden="true" />
                {text.again}
              </button>
              <button
                type="button"
                className="button rating-know"
                disabled={!session.flipped}
                onClick={() => rate('good')}
              >
                <Check size={18} aria-hidden="true" />
                {text.know}
              </button>
            </div>
          </>
        )}
      </section>
    </section>
  )
}
