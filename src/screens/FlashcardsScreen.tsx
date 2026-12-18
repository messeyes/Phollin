import { useEffect, useState } from 'react'
import { Check, RotateCw, Volume2 } from 'lucide-react'
import { DEFAULT_FLASHCARD_PREFERENCES } from '../data/flashcard-preferences'
import { loadFlashcardPreferences, saveFlashcardPreferences } from '../data/flashcard-preferences'
import type { FlashcardPreferences } from '../data/flashcard-preferences'
import { logReview } from '../data/review-events'
import { buildFreshWords } from '../data/seen-words'
import { useDictionaryStatus } from '../data/useDictionaryStatus'
import { vocabularyService } from '../data/vocabulary-service'
import { todayLocal } from '../domain/dates'
import type { ReviewRating } from '../domain/review'
import { LEVELS, type VocabularyItem } from '../domain/vocabulary'
import { messages } from '../i18n'
import { frenchText } from '../study/session'
import { useFrenchVoice } from '../study/useFrenchVoice'
import { useProgress } from '../data/useProgress'

const text = messages.flashcards

interface ActiveSession {
  items: VocabularyItem[]
  index: number
  flipped: boolean
}

async function makeSession(preferences: FlashcardPreferences): Promise<ActiveSession> {
  const pool = await vocabularyService.getWords({ level: preferences.level })
  const items = await buildFreshWords(
    'flashcards',
    preferences.level,
    pool,
    preferences.perSession,
  )
  return { items, index: 0, flipped: false }
}

export function FlashcardsScreen() {
  const dictionary = useDictionaryStatus()
  const { ready: progressReady, record } = useProgress()
  const voice = useFrenchVoice()
  const [preferences, setPreferences] = useState<FlashcardPreferences>(
    DEFAULT_FLASHCARD_PREFERENCES,
  )
  const [session, setSession] = useState<ActiveSession | null>(null)

  useEffect(() => {
    if (!progressReady || !dictionary.ready) return
    if (!dictionary.installed) return

    let active = true
    loadFlashcardPreferences().then(async (saved) => {
      if (!active) return
      setPreferences(saved)
      const next = await makeSession(saved)
      if (active) setSession(next)
    })

    return () => {
      active = false
    }
  }, [progressReady, dictionary.ready, dictionary.installed])

  function changeLevel(level: FlashcardPreferences['level']) {
    const next = { ...preferences, level }
    setPreferences(next)
    void saveFlashcardPreferences(next)
    void makeSession(next).then(setSession)
  }

  function restart() {
    void makeSession(preferences).then(setSession)
  }

  function rate(rating: Extract<ReviewRating, 'again' | 'good'>) {
    if (!session) return
    const item = session.items[session.index]
    if (!item || !session.flipped) return

    record(item.id, rating, todayLocal())
    void logReview(item.id, rating)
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
            <p>{messages.dictionary.needForStudy}</p>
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
            {LEVELS.map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </select>
        </label>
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
              aria-label={session.flipped ? currentItem.translations.join(', ') : frenchText(currentItem)}
            >
              <span className="flashcard-language">FRANÇAIS</span>
              <span className="flashcard-word">{frenchText(currentItem)}</span>
              {session.flipped ? (
                <span className="flashcard-back">
                  <span className="flashcard-translation">
                    {currentItem.translations.join(', ')}
                  </span>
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
              <button
                type="button"
                className="button button-ghost"
                onClick={() => voice.speak(frenchText(currentItem))}
              >
                <Volume2 size={18} aria-hidden="true" />
                {text.audio}
              </button>
              {voice.checked && !voice.available ? (
                <span className="voice-warning">{text.voiceUnavailable}</span>
              ) : null}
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
