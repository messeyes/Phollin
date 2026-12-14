import { useEffect, useState } from 'react'
import { Volume2 } from 'lucide-react'
import {
  loadWiktionaryIndex,
  loadWiktionarySlang,
  normalizeWiktionaryWord,
  searchWiktionary,
  suggestWiktionary,
} from '../dictionary/wiktionary'
import type { WiktionaryEntry } from '../domain/wiktionary'
import { messages } from '../i18n'
import { useFrenchVoice } from '../study/useFrenchVoice'

interface WiktionaryPanelProps {
  query: string
  slangOnly?: boolean
}

export function WiktionaryPanel({ query, slangOnly = false }: WiktionaryPanelProps) {
  const [entries, setEntries] = useState<WiktionaryEntry[]>([])
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [available, setAvailable] = useState<boolean | null>(null)
  const voice = useFrenchVoice()

  useEffect(() => {
    let cancelled = false
    const term = query.trim()
    if (!term) return

    const timer = window.setTimeout(async () => {
      const index = await loadWiktionaryIndex()
      if (cancelled) return
      setAvailable(index !== null)
      if (!index) return

      if (slangOnly) {
        const normalized = normalizeWiktionaryWord(term)
        const slang = await loadWiktionarySlang()
        if (cancelled) return
        setEntries(
          slang
            .filter((entry) => entry.normalized.includes(normalized))
            .slice(0, 20),
        )
        return
      }

      const [results, words] = await Promise.all([
        searchWiktionary(term),
        suggestWiktionary(term),
      ])
      if (cancelled) return
      setEntries(results)
      setSuggestions(words)
    }, 200)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query, slangOnly])

  return (
    <section className="wiki-panel">
      <h2>{slangOnly ? messages.slang.offlineTitle : messages.dictionary.wikiTitle}</h2>
      <p className="muted small">
        {slangOnly ? messages.slang.offlineHint : messages.dictionary.wikiHint}
      </p>

      {available === false ? (
        <p className="empty-note">{messages.dictionary.wikiUnavailable}</p>
      ) : null}

      {suggestions.length > 0 ? (
        <div className="suggestion-row">
          {suggestions.map((word) => (
            <span key={word} className="suggestion-chip">
              {word}
            </span>
          ))}
        </div>
      ) : null}

      {entries.length > 0 ? (
        <div className="wiki-list">
          {entries.map((entry, position) => (
            <article className="wiki-card" key={`${entry.word}-${entry.partOfSpeech}-${position}`}>
              <div className="wiki-heading">
                <h3>{entry.word}</h3>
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
              </div>
              <p className="dictionary-meta">
                {entry.partOfSpeech}
                {entry.gender ? ` · ${entry.gender}` : ''}
                {entry.ipa ? ` · ${entry.ipa}` : ''}
              </p>
              {entry.translation || entry.definition ? (
                <p className="wiki-translation">{entry.translation ?? entry.definition}</p>
              ) : null}
              {entry.meanings.length > 0 ? (
                <ul className="dictionary-meanings">
                  {entry.meanings.map((meaning, index) => (
                    <li key={`${meaning}-${index}`}>{meaning}</li>
                  ))}
                </ul>
              ) : null}
              {entry.example ? (
                <p className="wiki-example">
                  {entry.example}
                  {entry.exampleTranslation ? ` — ${entry.exampleTranslation}` : ''}
                </p>
              ) : null}
              {entry.tags.length > 0 ? (
                <p className="dictionary-meta">{entry.tags.join(' · ')}</p>
              ) : null}
            </article>
          ))}
        </div>
      ) : available === true && query.trim() ? (
        <p className="empty-note">
          {slangOnly ? messages.slang.offlineEmpty : messages.dictionary.wikiEmpty}
        </p>
      ) : null}

      <p className="wiki-credit">{messages.dictionary.credits}</p>
    </section>
  )
}
