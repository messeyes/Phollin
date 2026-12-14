import { useMemo, useState } from 'react'
import { createCustomWord } from '../data/custom-vocabulary'
import { recordStudyActivity } from '../data/planner-store'
import { useLibrary } from '../data/useLibrary'
import { useProgress } from '../data/useProgress'
import { EMPTY_FILTERS, filterVocabulary, type VocabularyFilters } from '../dictionary/filter'
import { analyzeFrenchText, type TextAnalysis } from '../dictionary/text-analysis'
import { todayLocal } from '../domain/dates'
import {
  ALL_LEVELS,
  PERSONAL_LEVEL,
  type Level,
  type VocabularyItem,
} from '../domain/vocabulary'
import { messages } from '../i18n'
import {
  buildSelectionSession,
  frenchText,
  type SessionCard,
} from '../study/session'
import { StudySession } from '../study/StudySession'
import { useFrenchVoice } from '../study/useFrenchVoice'

function levelLabel(level: Level): string {
  return level === PERSONAL_LEVEL ? messages.dictionary.personalLevel : level
}

function themeLabel(theme: string): string {
  return theme.charAt(0).toUpperCase() + theme.slice(1).replaceAll('-', ' ')
}

interface SearchTabProps {
  vocabulary: readonly VocabularyItem[]
  favorites: ReadonlySet<string>
  onToggleFavorite: (id: string) => void
  onStudy: (words: readonly VocabularyItem[]) => void
}

function SearchTab({ vocabulary, favorites, onToggleFavorite, onStudy }: SearchTabProps) {
  const [filters, setFilters] = useState<VocabularyFilters>(EMPTY_FILTERS)

  const themes = useMemo(
    () => [...new Set(vocabulary.map((item) => item.theme))].sort((left, right) => left.localeCompare(right, 'pt')),
    [vocabulary],
  )
  const filtered = useMemo(
    () => filterVocabulary(vocabulary, filters, favorites),
    [vocabulary, filters, favorites],
  )

  return (
    <>
      <div className="dictionary-controls">
        <input
          className="search-input"
          type="search"
          value={filters.query}
          onChange={(event) => setFilters({ ...filters, query: event.target.value })}
          placeholder={messages.dictionary.search.placeholder}
          aria-label={messages.dictionary.search.placeholder}
        />

        <div className="filters">
          <label className="filter-field">
            {messages.dictionary.search.level}
            <select
              value={filters.level}
              onChange={(event) =>
                setFilters({ ...filters, level: event.target.value as Level | 'all' })
              }
            >
              <option value="all">{messages.dictionary.search.allLevels}</option>
              {ALL_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {levelLabel(level)}
                </option>
              ))}
            </select>
          </label>

          <label className="filter-field">
            {messages.dictionary.search.theme}
            <select
              value={filters.theme}
              onChange={(event) => setFilters({ ...filters, theme: event.target.value })}
            >
              <option value="all">{messages.dictionary.search.allThemes}</option>
              {themes.map((theme) => (
                <option key={theme} value={theme}>
                  {themeLabel(theme)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="checkbox">
          <input
            type="checkbox"
            checked={filters.favoritesOnly}
            onChange={(event) =>
              setFilters({ ...filters, favoritesOnly: event.target.checked })
            }
          />
          {messages.dictionary.search.favoritesOnly}
        </label>
      </div>

      <p className="muted small">{messages.dictionary.search.results(filtered.length)}</p>

      {filtered.length > 0 ? (
        <button className="primary" onClick={() => onStudy(filtered)}>
          {messages.dictionary.search.studySelection(filtered.length)}
        </button>
      ) : (
        <p className="done">{messages.dictionary.search.empty}</p>
      )}

      <ul className="word-list">
        {filtered.map((item) => {
          const favorite = favorites.has(item.id)

          return (
            <li key={item.id} className="word-item">
              <div className="word-main">
                <div className="word-title">
                  {frenchText(item)}
                  {item.ipa ? <span className="ipa"> {item.ipa}</span> : null}
                </div>
                <div className="word-translation">
                  {item.translations.join(', ')}
                </div>
                <div className="word-meta">
                  <span className="badge">{levelLabel(item.level)}</span>
                  <span>{themeLabel(item.theme)}</span>
                </div>
              </div>

              <button
                type="button"
                className={`star${favorite ? ' active' : ''}`}
                onClick={() => onToggleFavorite(item.id)}
                aria-label={
                  favorite
                    ? messages.dictionary.favoriteRemove
                    : messages.dictionary.favoriteAdd
                }
                aria-pressed={favorite}
              >
                {favorite ? '★' : '☆'}
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}

interface TextTabProps {
  vocabulary: readonly VocabularyItem[]
  onAddWords: (words: readonly VocabularyItem[]) => Promise<void>
}

function TextTab({ vocabulary, onAddWords }: TextTabProps) {
  const [text, setText] = useState('')
  const [analysis, setAnalysis] = useState<TextAnalysis | null>(null)
  const [translations, setTranslations] = useState<Record<string, string>>({})
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  const analyze = () => {
    if (!text.trim()) {
      setError(messages.dictionary.text.empty)
      return
    }

    const result = analyzeFrenchText(text, vocabulary)
    setAnalysis(result)
    setTranslations(
      Object.fromEntries(result.unknown.map((word) => [word, ''])),
    )
    setConfirming(false)
    setStatus('')
    setError('')
  }

  const filled =
    analysis?.unknown.every((word) => (translations[word] ?? '').trim() !== '') ?? false

  const requestSave = () => {
    if (!analysis || analysis.unknown.length === 0) return
    if (!filled) {
      setError(messages.dictionary.text.missing)
      return
    }

    setError('')
    setConfirming(true)
  }

  const confirmSave = async () => {
    if (!analysis) return

    const words = analysis.unknown.map((word) =>
      createCustomWord(word, translations[word] ?? ''),
    )
    setSaving(true)

    try {
      await onAddWords(words)
      setStatus(messages.dictionary.text.saved(words.length))
      setAnalysis(null)
      setText('')
      setTranslations({})
      setConfirming(false)
      setError('')
    } catch {
      setError(messages.dictionary.text.failed)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <label className="filter-field">
        {messages.dictionary.text.placeholder}
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={messages.dictionary.text.placeholder}
        />
      </label>

      <button className="primary" onClick={analyze}>
        {messages.dictionary.text.analyze}
      </button>

      {status ? <p className="status-ok">{status}</p> : null}
      {error ? (
        <p className="status-error" role="alert">
          {error}
        </p>
      ) : null}

      {analysis ? (
        <>
          <p className="muted small">
            {messages.dictionary.text.known(analysis.known.length)} ·{' '}
            {messages.dictionary.text.ignored(analysis.ignoredCount)}
          </p>

          {analysis.unknown.length === 0 ? (
            <p className="done">{messages.dictionary.text.nothingNew}</p>
          ) : (
            <>
              <h2>{messages.dictionary.text.unknownTitle}</h2>
              <p className="muted small">{messages.dictionary.text.unknownHint}</p>

              <ul className="unknown-list">
                {analysis.unknown.map((word) => (
                  <li key={word} className="unknown-row">
                    <span>{word}</span>
                    <input
                      value={translations[word] ?? ''}
                      onChange={(event) =>
                        setTranslations({ ...translations, [word]: event.target.value })
                      }
                      placeholder={messages.dictionary.text.translation}
                      aria-label={`${messages.dictionary.text.translation}: ${word}`}
                    />
                  </li>
                ))}
              </ul>

              {confirming ? (
                <div className="confirm-box">
                  <p>{messages.dictionary.text.confirm(analysis.unknown.length)}</p>
                  <p className="muted small">{messages.dictionary.text.confirmHint}</p>
                  <div className="confirm-actions">
                    <button className="primary" onClick={confirmSave} disabled={saving}>
                      {messages.dictionary.text.confirmButton}
                    </button>
                    <button
                      className="secondary"
                      onClick={() => setConfirming(false)}
                      disabled={saving}
                    >
                      {messages.dictionary.text.cancel}
                    </button>
                  </div>
                </div>
              ) : (
                <button className="primary" onClick={requestSave}>
                  {messages.dictionary.text.save(analysis.unknown.length)}
                </button>
              )}
            </>
          )}
        </>
      ) : null}
    </>
  )
}

export function DictionaryScreen() {
  const library = useLibrary()
  const { ready, record } = useProgress()
  const voice = useFrenchVoice()
  const [tab, setTab] = useState<'search' | 'text'>('search')
  const [running, setRunning] = useState<SessionCard[] | null>(null)
  const [finished, setFinished] = useState<number | null>(null)

  if (!library.ready || !ready) {
    return <p className="muted">{messages.dictionary.loading}</p>
  }

  if (running) {
    return (
      <StudySession
        mode="review"
        cards={running}
        voice={voice}
        onAnswer={(itemId, rating) => record(itemId, rating, todayLocal())}
        onActivity={() => void recordStudyActivity(todayLocal())}
        onFinish={(count) => {
          setFinished(count)
          setRunning(null)
        }}
        onExit={() => setRunning(null)}
      />
    )
  }

  const studySelection = (words: readonly VocabularyItem[]) => {
    setFinished(null)
    setRunning(buildSelectionSession(words))
  }

  return (
    <section className="dictionary">
      <h1>{messages.dictionary.title}</h1>

      <div className="tabs">
        <button
          className={tab === 'search' ? 'tab active' : 'tab'}
          onClick={() => setTab('search')}
          aria-pressed={tab === 'search'}
        >
          {messages.dictionary.tabs.search}
        </button>
        <button
          className={tab === 'text' ? 'tab active' : 'tab'}
          onClick={() => setTab('text')}
          aria-pressed={tab === 'text'}
        >
          {messages.dictionary.tabs.text}
        </button>
      </div>

      {finished !== null ? (
        <p className="status-ok" role="status">
          {messages.study.reviewDone} — {messages.study.answered(finished)}
        </p>
      ) : null}

      {tab === 'search' ? (
        <SearchTab
          vocabulary={library.vocabulary}
          favorites={library.favorites}
          onToggleFavorite={library.toggleFavorite}
          onStudy={studySelection}
        />
      ) : (
        <TextTab vocabulary={library.vocabulary} onAddWords={library.addWords} />
      )}
    </section>
  )
}
