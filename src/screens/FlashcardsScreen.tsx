import { useEffect, useState, type FormEvent } from 'react'
import { Check, Layers, Pencil, RotateCw, Trash2, Volume2 } from 'lucide-react'
import { todayLocal } from '../domain/dates'
import type { Deck } from '../domain/deck'
import type { ReviewRating } from '../domain/review'
import { LEVELS, type VocabularyItem } from '../domain/vocabulary'
import {
  DEFAULT_FLASHCARD_PREFERENCES,
  loadDecks,
  loadFlashcardPreferences,
  newDeck,
  removeDeck,
  saveDeck,
  saveFlashcardPreferences,
  type FlashcardPreferences,
} from '../data/deck-store'
import { logReview } from '../data/review-events'
import { useLibrary } from '../data/useLibrary'
import { useProgress } from '../data/useProgress'
import { messages } from '../i18n'
import { buildDeckSelection, frenchText } from '../study/session'
import { useFrenchVoice } from '../study/useFrenchVoice'

const text = messages.flashcards

interface ActiveSession {
  deckId: string
  items: VocabularyItem[]
  index: number
  flipped: boolean
}

export function FlashcardsScreen() {
  const { vocabulary, ready: libraryReady } = useLibrary()
  const { progress, ready: progressReady, record } = useProgress()
  const voice = useFrenchVoice()
  const [decks, setDecks] = useState<Deck[]>([])
  const [decksReady, setDecksReady] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [session, setSession] = useState<ActiveSession | null>(null)
  const [newDeckName, setNewDeckName] = useState('')
  const [preferences, setPreferences] = useState<FlashcardPreferences>(
    DEFAULT_FLASHCARD_PREFERENCES,
  )

  useEffect(() => {
    if (!libraryReady) return
    let active = true

    Promise.all([loadDecks(vocabulary), loadFlashcardPreferences()]).then(
      ([loaded, saved]) => {
        if (!active) return
        setDecks(loaded)
        setPreferences(saved)
        setDecksReady(true)
      },
    )

    return () => {
      active = false
    }
  }, [libraryReady, vocabulary])

  const selectedDeck = decks.find((deck) => deck.id === selectedId) ?? null

  function updatePreferences(patch: Partial<FlashcardPreferences>) {
    const next = { ...preferences, ...patch }
    setPreferences(next)
    void saveFlashcardPreferences(next)
  }

  function startReview(deck: Deck) {
    if (!progressReady) return
    setSelectedId(deck.id)
    setSession({
      deckId: deck.id,
      items: buildDeckSelection(vocabulary, deck.wordIds, progress, preferences.perSession),
      index: 0,
      flipped: false,
    })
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

  async function updateDeck(deck: Deck) {
    await saveDeck(deck)
    setDecks((current) => current.map((entry) => (entry.id === deck.id ? deck : entry)))
  }

  async function createDeck(event: FormEvent) {
    event.preventDefault()
    const name = newDeckName.trim()
    if (!name) return

    const pool = vocabulary.filter(
      (item) => preferences.level === 'ALL' || item.level === preferences.level,
    )
    const wordIds = buildDeckSelection(
      vocabulary,
      pool.map((item) => item.id),
      progress,
      preferences.perSession,
    ).map((item) => item.id)
    const deck = { ...newDeck(name), wordIds }

    await saveDeck(deck)
    setDecks((current) => [...current, deck])
    setNewDeckName('')
  }

  async function renameDeck(deck: Deck) {
    const name = window.prompt(text.rename, deck.name)?.trim()
    if (!name || name === deck.name) return
    await updateDeck({ ...deck, name })
  }

  async function deleteDeck(deck: Deck) {
    if (!window.confirm(text.deleteConfirm(deck.name))) return
    await removeDeck(deck.id)
    setDecks((current) => current.filter((entry) => entry.id !== deck.id))
    if (selectedId === deck.id) {
      setSelectedId(null)
      setSession(null)
    }
  }

  function renderDeckList(decksToShow: Deck[]) {
    return (
      <ul className="deck-list">
        {decksToShow.map((deck) => (
          <li key={deck.id} className="deck-row">
            <button
              type="button"
              className="deck-button"
              onClick={() => startReview(deck)}
              aria-pressed={selectedId === deck.id}
            >
              <span className="deck-icon" aria-hidden="true">
                <Layers size={18} />
              </span>
              <span className="deck-copy">
                <span className="deck-name">{deck.name}</span>
                <span className="deck-meta">{text.deckCount(deck.wordIds.length)}</span>
              </span>
            </button>
            {deck.kind === 'personal' ? (
              <div className="deck-actions">
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`${text.rename}: ${deck.name}`}
                  onClick={() => void renameDeck(deck)}
                >
                  <Pencil size={16} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`${text.delete}: ${deck.name}`}
                  onClick={() => void deleteDeck(deck)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    )
  }

  if (!decksReady || !progressReady) {
    return (
      <section className="page">
        <header className="page-header">
          <h1>{messages.pages.flashcards.title}</h1>
          <p>{messages.pages.flashcards.description}</p>
        </header>
        <div className="panel placeholder-panel">{text.loading}</div>
      </section>
    )
  }

  const platformDecks = decks.filter((deck) => deck.kind === 'platform')
  const personalDecks = decks.filter((deck) => deck.kind === 'personal')
  const currentItem = session?.items[session.index]

  return (
    <section className="page">
      <header className="page-header">
        <h1>{messages.pages.flashcards.title}</h1>
        <p>{messages.pages.flashcards.description}</p>
      </header>

      <div className="deck-columns">
        <section className="panel deck-panel deck-panel-platform" aria-labelledby="platform-decks">
          <h2 id="platform-decks">{text.platformTitle}</h2>
          {renderDeckList(platformDecks)}
        </section>

        <section className="panel deck-panel deck-panel-personal" aria-labelledby="personal-decks">
          <h2 id="personal-decks">{text.personalTitle}</h2>
          {renderDeckList(personalDecks)}
          <form className="new-deck-form" onSubmit={(event) => void createDeck(event)}>
            <input
              type="text"
              value={newDeckName}
              onChange={(event) => setNewDeckName(event.target.value)}
              placeholder={text.newDeckPlaceholder}
              aria-label={text.newDeckPlaceholder}
              maxLength={40}
            />
            <select
              value={preferences.level}
              onChange={(event) => updatePreferences({ level: event.target.value as FlashcardPreferences['level'] })}
              aria-label={text.level}
            >
              <option value="ALL">{text.allLevels}</option>
              {LEVELS.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={200}
              value={preferences.perSession}
              onChange={(event) => {
                const value = Number(event.target.value)
                if (Number.isInteger(value) && value >= 1 && value <= 200) {
                  updatePreferences({ perSession: value })
                }
              }}
              aria-label={text.perSession}
            />
            <button type="submit" className="button button-primary" disabled={!newDeckName.trim()}>
              {text.newDeck}
            </button>
          </form>
        </section>
      </div>

      <section className="panel review-panel" aria-labelledby="review-title">
        <header className="review-head">
          <h2 id="review-title">
            {selectedDeck ? selectedDeck.name : text.reviewTitle}
          </h2>
          {session && session.items.length > 0 && session.index < session.items.length ? (
            <span className="review-counter">
              {text.progress(session.index + 1, session.items.length)}
            </span>
          ) : null}
        </header>

        {!session ? (
          <p className="review-hint">{text.chooseDeck}</p>
        ) : session.items.length === 0 ? (
          <div className="review-finished">
            <Check size={28} aria-hidden="true" />
            <p className="review-finished-title">
              {selectedDeck?.wordIds.length === 0 ? text.emptyDeck : text.finished}
            </p>
            {selectedDeck && selectedDeck.wordIds.length > 0 ? (
              <p className="review-hint">{text.finishedHint}</p>
            ) : null}
          </div>
        ) : !currentItem ? (
          <div className="review-finished">
            <Check size={28} aria-hidden="true" />
            <p className="review-finished-title">{text.finished}</p>
            <p className="review-hint">{text.finishedHint}</p>
            <button
              type="button"
              className="button button-primary"
              onClick={() => selectedDeck && startReview(selectedDeck)}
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
