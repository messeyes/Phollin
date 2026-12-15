import { useEffect, useState } from 'react'
import { Star, Volume2 } from 'lucide-react'
import { normalizeWiktionaryWord } from '../dictionary/wiktionary'
import {
  loadDictionaryInstallStatus,
  loadDictionarySlangEntries,
  type DictionaryInstallStatus,
} from '../data/dictionary-store'
import { searchDictionaryEntries, suggestDictionaryEntries } from '../data/dictionary-search'
import {
  formatDictionarySize,
  useDictionaryInstall,
} from '../data/useDictionaryInstall'
import type { WiktionaryEntry } from '../domain/wiktionary'
import { messages } from '../i18n'
import { useFrenchVoice } from '../study/useFrenchVoice'

interface WiktionaryPanelProps {
  query: string
  slangOnly?: boolean
  favorites?: ReadonlySet<string>
  onToggleFavorite?: (entry: WiktionaryEntry) => void | Promise<void>
  onSelectSuggestion?: (word: string) => void
}

const PAGE_SIZE = 20
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

export function WiktionaryPanel({
  query,
  slangOnly = false,
  favorites,
  onToggleFavorite,
  onSelectSuggestion,
}: WiktionaryPanelProps) {
  const download = useDictionaryInstall()
  const [status, setStatus] = useState<DictionaryInstallStatus | null>(null)
  const [entries, setEntries] = useState<WiktionaryEntry[]>([])
  const [total, setTotal] = useState(0)
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [page, setPage] = useState(0)
  const [letter, setLetter] = useState<string | null>(null)
  const [lastQuery, setLastQuery] = useState(query)
  const [loading, setLoading] = useState(false)
  const voice = useFrenchVoice()

  if (lastQuery !== query) {
    setLastQuery(query)
    setPage(0)
  }

  if (query.trim() && letter !== null) {
    setLetter(null)
  }

  useEffect(() => {
    let cancelled = false

    loadDictionaryInstallStatus()
      .then((next) => {
        if (!cancelled) setStatus(next)
      })
      .catch(() => {
        if (!cancelled) {
          setStatus({ installed: false, version: null, count: 0, bytes: 0, chunks: [] })
        }
      })

    return () => {
      cancelled = true
    }
  }, [download.phase, download.version])

  useEffect(() => {
    let cancelled = false
    const term = query.trim()
    const offset = page * PAGE_SIZE

    const timer = window.setTimeout(async () => {
      setLoading(true)

      try {
        if (slangOnly) {
          const normalized = normalizeWiktionaryWord(term)
          const all = await loadDictionarySlangEntries()
          if (cancelled) return

          const filtered = all
            .filter(
              (entry) =>
                !normalized ||
                entry.normalized.includes(normalized) ||
                entry.forms.some((form) => normalizeWiktionaryWord(form).includes(normalized)) ||
                entry.translations.some((translation) =>
                  normalizeWiktionaryWord(translation).includes(normalized),
                ),
            )
            .sort((left, right) => left.normalized.localeCompare(right.normalized, 'fr'))

          setEntries(filtered.slice(offset, offset + PAGE_SIZE))
          setTotal(filtered.length)
          setSuggestions([])
        } else {
          const [result, words] = await Promise.all([
            searchDictionaryEntries({
              query: term,
              letter: term ? undefined : (letter ?? undefined),
              limit: PAGE_SIZE,
              offset,
            }),
            term ? suggestDictionaryEntries(term) : Promise.resolve<string[]>([]),
          ])
          if (cancelled) return

          setEntries(result.entries)
          setTotal(result.total)
          setSuggestions(words)
        }
      } catch {
        if (!cancelled) {
          setEntries([])
          setTotal(0)
          setSuggestions([])
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, 200)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query, letter, slangOnly, page, download.completedChunks, download.phase, download.version])

  const downloadingDictionary =
    download.phase === 'checking' ||
    (download.phase === 'downloading' && download.completedChunks === 0)
  const showPager = total > PAGE_SIZE
  const hasNext = page * PAGE_SIZE + entries.length < total
  const emptyMessage = slangOnly ? messages.slang.offlineEmpty : messages.dictionary.wikiEmpty

  return (
    <section className="wiki-panel">
      <h2>{slangOnly ? messages.slang.offlineTitle : messages.dictionary.wikiTitle}</h2>
      <p className="muted small">
        {slangOnly ? messages.slang.offlineHint : messages.dictionary.wikiHint}
      </p>

      {status?.installed ? (
        <p className="dictionary-meta">
          {messages.dictionary.installedInfo(
            status.count,
            formatDictionarySize(status.bytes),
          )}
        </p>
      ) : null}

      {!slangOnly && onSelectSuggestion ? (
        <div className="wiki-letters" role="group" aria-label={messages.dictionary.lettersLabel}>
          {LETTERS.map((item) => {
            const value = item.toLowerCase()
            return (
              <button
                key={item}
                type="button"
                className={`letter-button${letter === value ? ' active' : ''}`}
                aria-pressed={letter === value}
                onClick={() => {
                  setLetter(letter === value ? null : value)
                  setPage(0)
                  onSelectSuggestion('')
                }}
              >
                {item}
              </button>
            )
          })}
        </div>
      ) : null}

      {suggestions.length > 0 ? (
        <div className="suggestion-row">
          {suggestions.map((word) =>
            onSelectSuggestion ? (
              <button
                key={word}
                type="button"
                className="suggestion-chip"
                onClick={() => onSelectSuggestion(word)}
              >
                {word}
              </button>
            ) : (
              <span key={word} className="suggestion-chip">
                {word}
              </span>
            ),
          )}
        </div>
      ) : null}

      {total > 0 ? (
        <p className="dictionary-meta" role="status">
          {messages.dictionary.search.results(total)}
        </p>
      ) : null}

      {entries.length > 0 ? (
        <div className="wiki-list">
          {entries.map((entry) => {
            const isFavorite = favorites?.has(entry.id) ?? false
            const translations = entry.translations.length
              ? entry.translations
              : entry.translation
                ? [entry.translation]
                : []
            const meanings = entry.meanings.length
              ? entry.meanings
              : entry.definition
                ? [entry.definition]
                : []
            const meta = [
              entry.partOfSpeech,
              entry.gender,
              entry.ipa,
              entry.level ? `${messages.dictionary.level}: ${entry.level}` : null,
            ]
              .filter(Boolean)
              .join(' · ')
            const playEntry = () => {
              if (entry.audio) {
                const audio = new Audio(entry.audio)
                void audio.play().catch(() => {
                  if (voice.available) voice.speak(entry.word)
                })
              } else {
                voice.speak(entry.word)
              }
            }

            return (
              <article className="wiki-card" key={entry.id}>
                <div className="wiki-heading">
                  <h3>{entry.word}</h3>
                  <div className="wiki-heading-actions">
                    {entry.audio || voice.available ? (
                      <button
                        type="button"
                        className="icon-button"
                        onClick={playEntry}
                        aria-label={`${messages.dictionary.listen}: ${entry.word}`}
                      >
                        <Volume2 size={17} aria-hidden="true" />
                      </button>
                    ) : null}
                    {onToggleFavorite ? (
                      <button
                        type="button"
                        className="icon-button star-button"
                        onClick={() => void onToggleFavorite(entry)}
                        aria-label={`${isFavorite ? messages.dictionary.favoriteRemove : messages.dictionary.favoriteAdd}: ${entry.word}`}
                        aria-pressed={isFavorite}
                      >
                        <Star
                          size={17}
                          aria-hidden="true"
                          fill={isFavorite ? 'currentColor' : 'none'}
                        />
                      </button>
                    ) : null}
                  </div>
                </div>

                {meta ? <p className="dictionary-meta">{meta}</p> : null}

                {translations.length > 0 ? (
                  <p className="wiki-translation">{translations.join(', ')}</p>
                ) : null}

                {meanings.length > 0 ? (
                  <>
                    {translations.length === 0 ? (
                      <p className="dictionary-meta">{messages.dictionary.definitionFr}</p>
                    ) : null}
                    <ul className="dictionary-meanings">
                      {meanings.map((meaning, index) => (
                        <li key={`${meaning}-${index}`}>{meaning}</li>
                      ))}
                    </ul>
                  </>
                ) : null}

                {entry.example ? (
                  <p className="wiki-example">
                    {entry.example}
                    {entry.exampleTranslation ? ` — ${entry.exampleTranslation}` : ''}
                  </p>
                ) : null}

                {entry.synonyms && entry.synonyms.length > 0 ? (
                  <p className="dictionary-meta">
                    {messages.dictionary.synonyms}: {entry.synonyms.join(', ')}
                  </p>
                ) : null}
                {entry.antonyms && entry.antonyms.length > 0 ? (
                  <p className="dictionary-meta">
                    {messages.dictionary.antonyms}: {entry.antonyms.join(', ')}
                  </p>
                ) : null}
                {entry.categories && entry.categories.length > 0 ? (
                  <p className="dictionary-meta">
                    {messages.dictionary.categories}: {entry.categories.join(', ')}
                  </p>
                ) : null}
                {entry.etymology && entry.etymology.length > 0 ? (
                  <p className="dictionary-meta">
                    {messages.dictionary.etymology}: {entry.etymology.join(' ')}
                  </p>
                ) : null}
                {entry.tags.length > 0 ? (
                  <p className="dictionary-meta">{entry.tags.join(' · ')}</p>
                ) : null}
              </article>
            )
          })}
        </div>
      ) : loading || downloadingDictionary ? (
        <p className="empty-note">{messages.dictionary.loading}</p>
      ) : (
        <p className="empty-note">{emptyMessage}</p>
      )}

      {showPager ? (
        <div className="wiki-pager">
          <button
            type="button"
            className="secondary"
            onClick={() => setPage((current) => Math.max(0, current - 1))}
            disabled={page === 0 || loading}
          >
            {messages.dictionary.previous}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => setPage((current) => current + 1)}
            disabled={!hasNext || loading}
          >
            {messages.dictionary.next}
          </button>
        </div>
      ) : null}

      <p className="wiki-credit">{messages.dictionary.credits}</p>
    </section>
  )
}
