import { useState } from 'react'
import { Search } from 'lucide-react'
import type { TranslationLanguage } from '../../domain/vocabulary'
import type { WiktionaryEntry } from '../../domain/wiktionary'
import { messages } from '../i18n'
import { useLanguage } from '../language/LanguageContext'
import { WiktionaryPanel } from './WiktionaryPanel'

interface SearchTabProps {
  favorites: ReadonlySet<string>
  onToggleDictionaryFavorite: (
    entry: WiktionaryEntry,
    translationLanguage: TranslationLanguage,
  ) => void | Promise<void>
}

export function DictionarySearchTab({ favorites, onToggleDictionaryFavorite }: SearchTabProps) {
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

