import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Check,
  Layers,
  ListPlus,
  Pencil,
  RotateCw,
  Trash2,
  Volume2,
} from 'lucide-react'
import { todayLocal } from '../domain/dates'
import type { Deck } from '../domain/deck'
import type { ReviewRating } from '../domain/review'
import type { VocabularyItem } from '../domain/vocabulary'
import {
  loadDecks,
  newDeck,
  removeDeck,
  saveDeck,
} from '../data/deck-store'
import { logReview } from '../data/review-events'
import { useLibrary } from '../data/useLibrary'
import { useProgress } from '../data/useProgress'
import { messages } from '../i18n'
import { buildDeckSession, frenchText } from '../study/session'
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
  const [editingId, setEditingId] = useState<string | null>(null)
  const [cardToAdd, setCardToAdd] = useState('')
  const [session, setSession] = useState<ActiveSession | null>(null)
  const [newDeckName, setNewDeckName] = useState('')

  useEffect(() => {
    if (!libraryReady) return
    let active = true

    loadDecks(vocabulary).then((loaded) => {
      if (!active) return
      setDecks(loaded)
      setDecksReady(true)
    })

    return () => {
      active = false
    }
  }, [libraryReady, vocabulary])

  const selectedDeck = decks.find((deck) => deck.id === selectedId) ?? null
  const editingDeck = decks.find((deck) => deck.id === editingId) ?? null
  const wordsById = useMemo(
    () => new Map(vocabulary.map((item) => [item.id, item])),
    [vocabulary],
  )
  const availableWords = editingDeck
    ? vocabulary.filter((item) => !editingDeck.wordIds.includes(item.id))
    : []

  function startReview(deck: Deck) {
    if (!progressReady) return
    setSelectedId(deck.id)
    setEditingId(null)
    setSession({
      deckId: deck.id,
      items: buildDeckSession(vocabulary, deck.wordIds, progress, todayLocal()),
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

    const deck = newDeck(name)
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
    if (editingId === deck.id) setEditingId(null)
  }

  async function addCard(event: FormEvent) {
    event.preventDefault()
    if (!editingDeck || !cardToAdd || editingDeck.wordIds.includes(cardToAdd)) return

    await updateDeck({
      ...editingDeck,
      wordIds: [...editingDeck.wordIds, cardToAdd],
    })
    setCardToAdd('')
  }

  async function removeCard(deck: Deck, wordId: string) {
    await updateDeck({
      ...deck,
      wordIds: deck.wordIds.filter((id) => id !== wordId),
    })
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
                  aria-label={`${text.addCard}: ${deck.name}`}
                  onClick={() => {
                    setEditingId(editingId === deck.id ? null : deck.id)
                    setCardToAdd('')
                  }}
                >
                  <ListPlus size={16} />
                </button>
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
            <button type="submit" className="button button-primary" disabled={!newDeckName.trim()}>
              {text.newDeck}
            </button>
          </form>
        </section>
      </div>

      {editingDeck ? (
        <section className="panel deck-editor" aria-labelledby="deck-editor-title">
          <header className="deck-editor-head">
            <h2 id="deck-editor-title">{editingDeck.name}</h2>
            <button
              type="button"
              className="button button-ghost"
              onClick={() => setEditingId(null)}
            >
              {messages.study.exit}
            </button>
          </header>
          <form className="add-card-form" onSubmit={(event) => void addCard(event)}>
            <select
              value={cardToAdd}
              onChange={(event) => setCardToAdd(event.target.value)}
              aria-label={text.addCardPlaceholder}
            >
              <option value="">{text.addCardPlaceholder}</option>
              {availableWords.map((item) => (
                <option key={item.id} value={item.id}>
                  {frenchText(item)} — {item.translations.join(', ')}
                </option>
              ))}
            </select>
            <button type="submit" className="button button-primary" disabled={!cardToAdd}>
              {text.addCard}
            </button>
          </form>
          {editingDeck.wordIds.length === 0 ? (
            <p className="deck-empty">{text.emptyDeck}</p>
          ) : (
            <ul className="card-chip-list">
              {editingDeck.wordIds.map((wordId) => {
                const item = wordsById.get(wordId)
                if (!item) return null
                return (
                  <li key={wordId}>
                    <span>{frenchText(item)}</span>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={text.removeCard(frenchText(item))}
                      onClick={() => void removeCard(editingDeck, wordId)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      ) : null}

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
