import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { createCustomWord } from '../data/custom-vocabulary'
import { addWordsToDeck, loadDecks } from '../data/deck-store'
import { useLibrary } from '../data/useLibrary'
import { EMPTY_FILTERS, filterVocabulary, type VocabularyFilters } from '../dictionary/filter'
import { analyzeFrenchText, type TextAnalysis } from '../dictionary/text-analysis'
import {
  ALL_LEVELS,
  PERSONAL_LEVEL,
  type Level,
  type VocabularyItem,
} from '../domain/vocabulary'
import type { WiktionaryEntry } from '../domain/wiktionary'
import { messages } from '../i18n'
import { VocabularyList } from './VocabularyList'
import { WiktionaryPanel } from './WiktionaryPanel'
import { WordStudy } from './WordStudy'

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
  onToggleDictionaryFavorite: (entry: WiktionaryEntry) => void | Promise<void>
  onStudy: (words: readonly VocabularyItem[]) => void
}

function SearchTab({
  vocabulary,
  favorites,
  onToggleFavorite,
  onToggleDictionaryFavorite,
  onStudy,
}: SearchTabProps) {
  const [filters, setFilters] = useState<VocabularyFilters>(EMPTY_FILTERS)
  const themes = useMemo(
    () =>
      [...new Set(vocabulary.map((item) => item.theme))].sort((left, right) =>
        left.localeCompare(right, 'pt'),
      ),
    [vocabulary],
  )
  const filtered = useMemo(
    () => filterVocabulary(vocabulary, filters, favorites),
    [vocabulary, filters, favorites],
  )

  return (
    <>
      <section className="panel vocab-toolbar">
        <label className="search-field">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={filters.query}
            onChange={(event) => setFilters({ ...filters, query: event.target.value })}
            placeholder={messages.dictionary.search.placeholder}
            aria-label={messages.dictionary.search.placeholder}
          />
        </label>

        <div className="vocab-filters">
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

          <label className="toggle-pill">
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

        <div className="vocab-results">
          <span>{messages.dictionary.search.results(filtered.length)}</span>
          {filtered.length > 0 ? (
            <button className="primary" onClick={() => onStudy(filtered)}>
              {messages.dictionary.search.studySelection(filtered.length)}
            </button>
          ) : null}
        </div>
      </section>

      {filtered.length === 0 ? (
        <p className="panel empty-note">{messages.dictionary.search.empty}</p>
      ) : (
        <VocabularyList
          items={filtered}
          favorites={favorites}
          onToggleFavorite={onToggleFavorite}
        />
      )}

      <WiktionaryPanel
        query={filters.query}
        favorites={favorites}
        onToggleFavorite={onToggleDictionaryFavorite}
        onSelectSuggestion={(word) => setFilters({ ...filters, query: word })}
      />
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
    setTranslations(Object.fromEntries(result.unknown.map((word) => [word, ''])))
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
      await loadDecks(vocabulary)
      await addWordsToDeck(
        'personal:vocabulario',
        words.map((word) => word.id),
      )
      setStatus(messages.dictionary.text.savedToDeck(words.length))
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
    <section className="panel text-panel">
      <label className="filter-field">
        {messages.dictionary.text.placeholder}
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={messages.dictionary.text.placeholder}
        />
      </label>

      <div className="vocab-results">
        <span>{messages.dictionary.text.unknownHint}</span>
        <button className="primary" onClick={analyze}>
          {messages.dictionary.text.analyze}
        </button>
      </div>

      {status ? <p className="vocab-status">{status}</p> : null}
      {error ? (
        <p className="status-error" role="alert">
          {error}
        </p>
      ) : null}

      {analysis ? (
        <>
          <p className="vocab-results">
            <span>
              {messages.dictionary.text.known(analysis.known.length)} ·{' '}
              {messages.dictionary.text.ignored(analysis.ignoredCount)}
            </span>
          </p>

          {analysis.unknown.length === 0 ? (
            <p className="empty-note">{messages.dictionary.text.nothingNew}</p>
          ) : (
            <>
              <h2>{messages.dictionary.text.unknownTitle}</h2>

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
    </section>
  )
}

export function DictionaryScreen() {
  const library = useLibrary()
  const [tab, setTab] = useState<'search' | 'text'>('search')
  const [running, setRunning] = useState<readonly VocabularyItem[] | null>(null)
  const [finished, setFinished] = useState<number | null>(null)

  if (!library.ready) {
    return (
      <section className="page">
        <header className="page-header">
          <h1>{messages.pages.dictionary.title}</h1>
          <p>{messages.pages.dictionary.description}</p>
        </header>
        <p className="panel empty-note">{messages.dictionary.loading}</p>
      </section>
    )
  }

  if (running) {
    return (
      <WordStudy
        words={running}
        onFinish={(count) => {
          setFinished(count)
          setRunning(null)
        }}
        onExit={() => setRunning(null)}
      />
    )
  }

  return (
    <section className="page">
      <header className="page-header">
        <h1>{messages.pages.dictionary.title}</h1>
        <p>{messages.pages.dictionary.description}</p>
      </header>

      <div className="segmented" role="tablist" aria-label={messages.dictionary.title}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'search'}
          className={tab === 'search' ? 'active' : ''}
          onClick={() => setTab('search')}
        >
          {messages.dictionary.tabs.search}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'text'}
          className={tab === 'text' ? 'active' : ''}
          onClick={() => setTab('text')}
        >
          {messages.dictionary.tabs.text}
        </button>
      </div>

      {finished !== null ? (
        <p className="panel vocab-status" role="status">
          {messages.study.reviewDone} — {messages.study.answered(finished)}
        </p>
      ) : null}

      {tab === 'search' ? (
        <SearchTab
          vocabulary={library.vocabulary}
          favorites={library.favorites}
          onToggleFavorite={library.toggleFavorite}
          onToggleDictionaryFavorite={library.toggleDictionaryFavorite}
          onStudy={setRunning}
        />
      ) : (
        <TextTab vocabulary={library.vocabulary} onAddWords={library.addWords} />
      )}
    </section>
  )
}
