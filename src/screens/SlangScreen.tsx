import { useMemo, useState } from 'react'
import { MessageCircle, Search } from 'lucide-react'
import { useLibrary } from '../data/useLibrary'
import type { VocabularyItem } from '../domain/vocabulary'
import { messages } from '../i18n'
import { VocabularyList } from './VocabularyList'
import { WiktionaryPanel } from './WiktionaryPanel'
import { WordStudy } from './WordStudy'

function matches(item: VocabularyItem, query: string): boolean {
  const term = query.trim().toLowerCase()
  if (!term) return true

  return [item.lemma, ...item.translations, item.example ?? ''].some((value) =>
    value.toLowerCase().includes(term),
  )
}

export function SlangScreen() {
  const library = useLibrary()
  const [query, setQuery] = useState('')
  const [running, setRunning] = useState<readonly VocabularyItem[] | null>(null)
  const [finished, setFinished] = useState<number | null>(null)

  const expressions = useMemo(
    () =>
      library.vocabulary.filter(
        (item) => item.register !== 'neutral' || item.theme === 'expressões cotidianas',
      ),
    [library.vocabulary],
  )
  const filtered = useMemo(
    () => expressions.filter((item) => matches(item, query)),
    [expressions, query],
  )

  if (!library.ready) {
    return (
      <section className="page">
        <header className="page-header">
          <h1>{messages.pages.slang.title}</h1>
          <p>{messages.pages.slang.description}</p>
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
        <h1>{messages.pages.slang.title}</h1>
        <p>{messages.pages.slang.description}</p>
      </header>

      <section className="panel slang-intro">
        <MessageCircle size={20} aria-hidden="true" />
        <p>{messages.slang.hint}</p>
      </section>

      <section className="panel vocab-toolbar">
        <label className="search-field">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={messages.slang.searchPlaceholder}
            aria-label={messages.slang.searchPlaceholder}
          />
        </label>
        <div className="vocab-results">
          <span>{messages.slang.results(filtered.length)}</span>
          {filtered.length > 0 ? (
            <button className="primary" onClick={() => setRunning(filtered)}>
              {messages.slang.study(filtered.length)}
            </button>
          ) : null}
        </div>
      </section>

      {finished !== null ? (
        <p className="panel vocab-status" role="status">
          {messages.study.reviewDone} — {messages.study.answered(finished)}
        </p>
      ) : null}

      {filtered.length === 0 ? (
        <p className="panel empty-note">{messages.slang.empty}</p>
      ) : (
        <VocabularyList
          items={filtered}
          favorites={library.favorites}
          onToggleFavorite={library.toggleFavorite}
        />
      )}

      <WiktionaryPanel
        query={query}
        slangOnly
        favorites={library.favorites}
        onToggleFavorite={library.toggleDictionaryFavorite}
        onSelectSuggestion={setQuery}
      />
    </section>
  )
}
