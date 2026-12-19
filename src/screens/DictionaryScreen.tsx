import { useState } from 'react'
import { Search } from 'lucide-react'
import { createCustomWord } from '../infrastructure/storage/custom-vocabulary'
import { useLibrary } from '../presentation/hooks/useLibrary'
import { analyzeFrenchText, type TextAnalysis } from '../domain/dictionary/text-analysis'
import type { TranslationLanguage, VocabularyItem } from '../domain/vocabulary'
import { useLanguage } from '../presentation/language/LanguageContext'
import { LANGUAGES } from '../domain/language/config'
import type { WiktionaryEntry } from '../domain/wiktionary'
import { messages } from '../i18n'
import { WiktionaryPanel } from './WiktionaryPanel'

interface SearchTabProps {
  favorites: ReadonlySet<string>
  onToggleDictionaryFavorite: (
    entry: WiktionaryEntry,
    translationLanguage: TranslationLanguage,
  ) => void | Promise<void>
}

function SearchTab({ favorites, onToggleDictionaryFavorite }: SearchTabProps) {
  const { config, language, preferences } = useLanguage()
  const [query, setQuery] = useState('')
  const translationLanguage: TranslationLanguage =
    language === 'fr' ? 'pt' : preferences.translationLanguage

  return (
    <>
      <section className="panel vocab-toolbar">
        <label className="search-field">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={messages.dictionary.search.placeholder(
              config.namePt,
              messages.study.translationLanguages[translationLanguage],
            )}
            aria-label={messages.dictionary.search.placeholder(
              config.namePt,
              messages.study.translationLanguages[translationLanguage],
            )}
          />
        </label>
      </section>

      <WiktionaryPanel
        query={query}
        favorites={favorites}
        onToggleFavorite={(entry) =>
          onToggleDictionaryFavorite(entry, translationLanguage)
        }
        onSelectSuggestion={setQuery}
      />
    </>
  )
}

interface TextTabProps {
  vocabulary: readonly VocabularyItem[]
  onAddWords: (words: readonly VocabularyItem[]) => Promise<void>
}

function TextTab({ vocabulary, onAddWords }: TextTabProps) {
  const { language, config } = useLanguage()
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
      createCustomWord(word, translations[word] ?? '', language),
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

  if (language !== 'fr') {
    return (
      <section className="panel text-panel">
        <p className="empty-note">
          {messages.dictionary.text.onlyFr(LANGUAGES.fr.namePt)}
        </p>
      </section>
    )
  }

  return (
    <section className="panel text-panel">
      <label className="filter-field">
        {messages.dictionary.text.placeholder(config.namePt)}
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={messages.dictionary.text.placeholder(config.namePt)}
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

      {tab === 'search' ? (
        <SearchTab
          favorites={library.favorites}
          onToggleDictionaryFavorite={library.toggleDictionaryFavorite}
        />
      ) : (
        <TextTab vocabulary={library.vocabulary} onAddWords={library.addWords} />
      )}
    </section>
  )
}
