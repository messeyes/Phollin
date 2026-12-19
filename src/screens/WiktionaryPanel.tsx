import { useEffect, useState } from 'react'
import { Star, Volume2 } from 'lucide-react'
import { normalizeWiktionaryWord } from '../domain/dictionary/normalize'
import {
  loadDictionaryInstallStatus,
  loadDictionarySlangEntries,
  type DictionaryInstallStatus,
} from '../infrastructure/storage/dictionary-store'
import { searchDictionaryEntries, suggestDictionaryEntries } from '../infrastructure/storage/dictionary-search'
import {
  formatDictionarySize,
  useDictionaryInstall,
} from '../presentation/hooks/useDictionaryInstall'
import type { TranslationLanguage } from '../domain/vocabulary'
import type { WiktionaryEntry } from '../domain/wiktionary'
import { messages } from '../i18n'
import { useLanguage } from '../presentation/language/LanguageContext'
import { useLanguageVoice } from '../study/useFrenchVoice'

interface WiktionaryPanelProps {
  query: string
  slangOnly?: boolean
  favorites?: ReadonlySet<string>
  onToggleFavorite?: (entry: WiktionaryEntry) => void | Promise<void>
  onSelectSuggestion?: (word: string) => void
}

const PAGE_SIZE = 20
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

function entryGlosses(entry: WiktionaryEntry): { pt: string[]; en: string[] } {
  const language = entry.language ?? 'fr'
  const pt =
    entry.glossaryPt && entry.glossaryPt.length > 0
      ? entry.glossaryPt
      : language === 'fr'
        ? entry.translations.length > 0
          ? entry.translations
          : entry.translation
            ? [entry.translation]
            : []
        : []
  return { pt, en: entry.glossaryEn ?? [] }
}

export function WiktionaryPanel({
  query,
  slangOnly = false,
  favorites,
  onToggleFavorite,
  onSelectSuggestion,
}: WiktionaryPanelProps) {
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

    loadDictionaryInstallStatus(language)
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
  }, [download.phase, download.version, language])

  useEffect(() => {
    let cancelled = false
    const term = query.trim()
    const offset = page * PAGE_SIZE

    const timer = window.setTimeout(async () => {
      setLoading(true)

      try {
        if (slangOnly) {
          const normalized = normalizeWiktionaryWord(term, language)
          const all = (await loadDictionarySlangEntries(language)).filter(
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
            searchDictionaryEntries({
              language,
              query: term,
              letter: term ? undefined : (letter ?? undefined),
              limit: PAGE_SIZE,
              offset,
            }),
            term ? suggestDictionaryEntries(term, 8, language) : Promise.resolve<string[]>([]),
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
          {entries.map((entry) => {
            const isFavorite = favorites?.has(entry.id) ?? false
            const glosses = entryGlosses(entry)
            const primaryGlosses =
              translationLanguage === 'pt' ? glosses.pt : glosses.en
            const missingPortuguese =
              translationLanguage === 'pt' &&
              primaryGlosses.length === 0 &&
              glosses.en.length > 0
            const shownGlosses = missingPortuguese ? glosses.en : primaryGlosses
            const meanings = entry.meanings.length
              ? entry.meanings
              : entry.definition
                ? [entry.definition]
                : []
            const entryLanguage = entry.language ?? 'fr'
            const reading =
              entry.reading && entry.reading !== entry.word ? entry.reading : null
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
                  if (voice.available) voice.speak(entry.reading ?? entry.word)
                })
              } else {
                voice.speak(entry.reading ?? entry.word)
              }
            }

            return (
              <article className="wiki-card" key={entry.id}>
                <div className="wiki-heading">
                  <div>
                    <h3 lang={entryLanguage}>{entry.word}</h3>
                    {reading ? (
                      <p className="wiki-reading" lang={entryLanguage}>
                        {reading}
                      </p>
                    ) : null}
                    {entry.romanization ? (
                      <p className="wiki-romanization">{entry.romanization}</p>
                    ) : null}
                  </div>
                  <div className="wiki-heading-actions">
                    <button
                      type="button"
                      className="icon-button"
                      onClick={playEntry}
                      disabled={!entry.audio && !voice.available}
                      aria-label={`${messages.dictionary.listen}: ${entry.word}`}
                    >
                      <Volume2 size={17} aria-hidden="true" />
                    </button>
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

                {shownGlosses.length > 0 ? (
                  <p
                    className="wiki-translation"
                    lang={missingPortuguese ? 'en' : translationLanguage}
                  >
                    {shownGlosses.join(', ')}
                  </p>
                ) : null}
                {missingPortuguese ? (
                  <p className="dictionary-meta">{messages.dictionary.noPortuguese}</p>
                ) : null}
                {!missingPortuguese &&
                translationLanguage === 'pt' &&
                entry.ptOrigin === 'automatica' &&
                shownGlosses.length > 0 ? (
                  <p className="dictionary-meta">{messages.dictionary.automaticTranslation}</p>
                ) : null}

                {shownGlosses.length === 0 && meanings.length > 0 && entryLanguage === 'fr' ? (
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
