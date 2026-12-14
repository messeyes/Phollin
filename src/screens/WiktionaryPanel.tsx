import { useEffect, useState } from 'react'
import { Download, Star, Volume2 } from 'lucide-react'
import { normalizeWiktionaryWord } from '../dictionary/wiktionary'
import {
  installDictionary,
  loadDictionaryInstallStatus,
  loadDictionarySlangEntries,
  type DictionaryInstallStatus,
} from '../data/dictionary-store'
import { searchDictionaryEntries, suggestDictionaryEntries } from '../data/dictionary-search'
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

function formatSize(bytes: number): string {
  if (bytes <= 0) return '0 MB'
  return `${Math.round(bytes / 1_000_000)} MB`
}

export function WiktionaryPanel({
  query,
  slangOnly = false,
  favorites,
  onToggleFavorite,
  onSelectSuggestion,
}: WiktionaryPanelProps) {
  const [status, setStatus] = useState<DictionaryInstallStatus | null>(null)
  const [entries, setEntries] = useState<WiktionaryEntry[]>([])
  const [total, setTotal] = useState(0)
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [page, setPage] = useState(0)
  const [lastQuery, setLastQuery] = useState(query)
  const [installing, setInstalling] = useState(false)
  const [progress, setProgress] = useState<[number, number]>([0, 0])
  const [installError, setInstallError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const voice = useFrenchVoice()

  if (lastQuery !== query) {
    setLastQuery(query)
    setPage(0)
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
  }, [])

  useEffect(() => {
    let cancelled = false
    const term = query.trim()
    const offset = page * PAGE_SIZE

    const timer = window.setTimeout(async () => {
      setLoading(true)

      if (!status?.installed) {
        if (!cancelled) {
          setEntries([])
          setTotal(0)
          setSuggestions([])
          setLoading(false)
        }
        return
      }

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
          return
        }

        const [result, words] = await Promise.all([
          searchDictionaryEntries({ query: term, limit: PAGE_SIZE, offset }),
          term ? suggestDictionaryEntries(term) : Promise.resolve<string[]>([]),
        ])
        if (cancelled) return

        setEntries(result.entries)
        setTotal(result.total)
        setSuggestions(words)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, 200)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query, slangOnly, page, status?.installed, status?.version])

  const install = async () => {
    setInstalling(true)
    setInstallError(null)
    setProgress([0, 0])

    try {
      await installDictionary((completed, totalParts) => {
        setProgress([completed, totalParts])
      })
      setStatus(await loadDictionaryInstallStatus())
    } catch {
      setInstallError(messages.dictionary.installFailed)
    } finally {
      setInstalling(false)
    }
  }

  const installed = status?.installed ?? false
  const showPager = installed && total > PAGE_SIZE
  const hasNext = page * PAGE_SIZE + entries.length < total

  return (
    <section className="wiki-panel">
      <h2>{slangOnly ? messages.slang.offlineTitle : messages.dictionary.wikiTitle}</h2>
      <p className="muted small">
        {slangOnly ? messages.slang.offlineHint : messages.dictionary.wikiHint}
      </p>

      {status === null ? (
        <p className="empty-note">{messages.dictionary.loading}</p>
      ) : installed ? (
        <div className="wiki-install">
          <span>{messages.dictionary.installedInfo(status.count, formatSize(status.bytes))}</span>
          <button type="button" className="secondary" onClick={() => void install()} disabled={installing}>
            <Download size={16} aria-hidden="true" />
            {installing ? messages.dictionary.installing : messages.dictionary.updateDictionary}
          </button>
        </div>
      ) : (
        <div className="wiki-install">
          <span>{messages.dictionary.installHint}</span>
          <button type="button" className="primary" onClick={() => void install()} disabled={installing}>
            <Download size={16} aria-hidden="true" />
            {installing ? messages.dictionary.installing : messages.dictionary.installDictionary}
          </button>
        </div>
      )}

      {installing && progress[1] > 0 ? (
        <p className="empty-note" role="status">
          {messages.dictionary.installProgress(progress[0], progress[1])}
        </p>
      ) : null}
      {installError ? (
        <p className="empty-note" role="alert">
          {installError}
        </p>
      ) : null}
      {!installed && status !== null ? (
        <p className="empty-note">{messages.dictionary.wikiUnavailable}</p>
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

      {installed && entries.length > 0 ? (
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

            return (
              <article className="wiki-card" key={entry.id}>
                <div className="wiki-heading">
                  <h3>{entry.word}</h3>
                  <div className="wiki-heading-actions">
                    {voice.available ? (
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => voice.speak(entry.word)}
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
                    <p className="dictionary-meta">{messages.dictionary.definitionFr}</p>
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
      ) : installed && !loading ? (
        <p className="empty-note">
          {slangOnly ? messages.slang.offlineEmpty : messages.dictionary.wikiEmpty}
        </p>
      ) : null}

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
