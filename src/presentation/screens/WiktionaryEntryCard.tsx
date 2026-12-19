import { Star, Volume2 } from 'lucide-react'
import type { TranslationLanguage } from '../../domain/vocabulary'
import type { WiktionaryEntry } from '../../domain/wiktionary'
import { messages } from '../i18n'
import type { LanguageVoice } from '../study/useLanguageVoice'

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

interface WiktionaryEntryCardProps {
  entry: WiktionaryEntry
  translationLanguage: TranslationLanguage
  voice: LanguageVoice
  isFavorite: boolean
  onToggleFavorite?: (entry: WiktionaryEntry) => void | Promise<void>
}

export function WiktionaryEntryCard({
  entry,
  translationLanguage,
  voice,
  isFavorite,
  onToggleFavorite,
}: WiktionaryEntryCardProps) {
  const glosses = entryGlosses(entry)
  const primaryGlosses = translationLanguage === 'pt' ? glosses.pt : glosses.en
  const missingPortuguese =
    translationLanguage === 'pt' && primaryGlosses.length === 0 && glosses.en.length > 0
  const shownGlosses = missingPortuguese ? glosses.en : primaryGlosses
  const meanings = entry.meanings.length
    ? entry.meanings
    : entry.definition
      ? [entry.definition]
      : []
  const entryLanguage = entry.language ?? 'fr'
  const reading = entry.reading && entry.reading !== entry.word ? entry.reading : null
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
    <article className="wiki-card">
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
              <Star size={17} aria-hidden="true" fill={isFavorite ? 'currentColor' : 'none'} />
            </button>
          ) : null}
        </div>
      </div>

      {meta ? <p className="dictionary-meta">{meta}</p> : null}

      {shownGlosses.length > 0 ? (
        <p className="wiki-translation" lang={missingPortuguese ? 'en' : translationLanguage}>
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
}
