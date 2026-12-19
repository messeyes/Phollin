import { useEffect, useState } from 'react'
import { normalizeWiktionaryWord } from '../../domain/dictionary/normalize'
import { useServices } from '../../app/ServicesContext'
import type { DictionaryInstallStatus } from '../../domain/dictionary/package'
import {
  formatDictionarySize,
  useDictionaryInstall,
} from '../hooks/useDictionaryInstall'
import type { TranslationLanguage } from '../../domain/vocabulary'
import type { WiktionaryEntry } from '../../domain/wiktionary'
import { messages } from '../i18n'
import { useLanguage } from '../language/LanguageContext'
import { useLanguageVoice } from '../study/useFrenchVoice'
import { WiktionaryEntryCard } from './WiktionaryEntryCard'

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
  const services = useServices()
  const { language, config, preferences } = useLanguage()
  const translationLanguage: TranslationLanguage =
    language === 'fr' ? 'pt' : preferences.translationLanguage
  const download = useDictionaryInstall(false, language)
  const [status, setStatus] = useState<DictionaryInstallStatus | null>(null)
  const [entries, setEntries] = useState<WiktionaryEntry[]>([])
  const [total, setTotal] = useState(0)
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [page, setPage] = useState(0)
  const [letter, setLetter] = useState<string | null>(null)
  const [lastQuery, setLastQuery] = useState(query)
  const [loading, setLoading] = useState(false)
  const voice = useLanguageVoice(language)

  if (lastQuery !== query) {
    setLastQuery(query)
    setPage(0)
  }

  if (query.trim() && letter !== null) {
    setLetter(null)
  }

  useEffect(() => {
    let cancelled = false

    services.dictionary.loadStatus(language)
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
  }, [download.phase, download.version, language, services])

  useEffect(() => {
    let cancelled = false
    const term = query.trim()
    const offset = page * PAGE_SIZE

    const timer = window.setTimeout(async () => {
      setLoading(true)

      try {
        if (slangOnly) {
          const normalized = normalizeWiktionaryWord(term, language)
          const all = (await services.dictionary.loadSlang(language)).filter(
            (entry) => (entry.language ?? 'fr') === language,
          )
          if (cancelled) return

          const filtered = all
            .filter(
              (entry) =>
                !normalized ||
                entry.normalized.includes(normalized) ||
                entry.forms.some((form) =>
                  normalizeWiktionaryWord(form, language).includes(normalized),
                ) ||
                entry.translations.some((translation) =>
                  normalizeWiktionaryWord(translation, language).includes(normalized),
                ),
            )
            .sort((left, right) => left.normalized.localeCompare(right.normalized, language))

          setEntries(filtered.slice(offset, offset + PAGE_SIZE))
          setTotal(filtered.length)
          setSuggestions([])
        } else {
          const [result, words] = await Promise.all([
            services.dictionary.search({
              language,
              query: term,
              letter: term ? undefined : (letter ?? undefined),
              limit: PAGE_SIZE,
              offset,
            }),
            term
              ? services.dictionary.suggest(term, 8, language)
              : Promise.resolve<string[]>([]),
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
  }, [
    query,
    letter,
    slangOnly,
    page,
    language,
    download.completedChunks,
    download.phase,
    download.version,
    services,
  ])

  const downloadingDictionary =
    download.phase === 'checking' ||
    (download.phase === 'downloading' && download.completedChunks === 0)
  const showPager = total > PAGE_SIZE
  const hasNext = page * PAGE_SIZE + entries.length < total
  const emptyMessage = slangOnly ? messages.slang.offlineEmpty : messages.dictionary.wikiEmpty
  const showLetters = !slangOnly && onSelectSuggestion && language !== 'ja'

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

      {voice.checked && !voice.available ? (
        <p className="voice-warning" role="status">
          {messages.study.voiceUnavailable(config.namePt)}
        </p>
      ) : null}

      {showLetters ? (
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
          {entries.map((entry) => (
            <WiktionaryEntryCard
              key={entry.id}
              entry={entry}
              translationLanguage={translationLanguage}
              voice={voice}
              isFavorite={favorites?.has(entry.id) ?? false}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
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
