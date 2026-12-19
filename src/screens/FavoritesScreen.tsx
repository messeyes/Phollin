import { useMemo, useState } from 'react'
import { Bookmark } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLibrary } from '../presentation/hooks/useLibrary'
import type { VocabularyItem } from '../domain/vocabulary'
import { messages } from '../i18n'
import { VocabularyList } from './VocabularyList'
import { useLanguage } from '../presentation/language/LanguageContext'
import { WordStudy } from './WordStudy'

export function FavoritesScreen() {
  const { language } = useLanguage()
  const library = useLibrary()
  const [running, setRunning] = useState<readonly VocabularyItem[] | null>(null)
  const [finished, setFinished] = useState<number | null>(null)

  const favorites = useMemo(
    () =>
      library.vocabulary.filter(
        (item) =>
          library.favorites.has(item.id) && (item.language ?? 'fr') === language,
      ),
    [library.vocabulary, library.favorites, language],
  )

  if (!library.ready) {
    return (
      <section className="page">
        <header className="page-header">
          <h1>{messages.pages.favorites.title}</h1>
          <p>{messages.pages.favorites.description}</p>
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
        <h1>{messages.pages.favorites.title}</h1>
        <p>{messages.pages.favorites.description}</p>
      </header>

      {favorites.length === 0 ? (
        <section className="panel favorites-empty">
          <Bookmark size={28} aria-hidden="true" />
          <h2>{messages.favorites.emptyTitle}</h2>
          <p>{messages.favorites.emptyHint}</p>
          <Link className="primary" to="/dictionary">
            {messages.favorites.browse}
          </Link>
        </section>
      ) : (
        <>
          <section className="panel vocab-toolbar">
            <p>{messages.favorites.hint}</p>
            <div className="vocab-results">
              <span>{messages.favorites.count(favorites.length)}</span>
              <button className="primary" onClick={() => setRunning(favorites)}>
                {messages.favorites.study(favorites.length)}
              </button>
            </div>
          </section>

          {finished !== null ? (
            <p className="panel vocab-status" role="status">
              {messages.study.reviewDone} — {messages.study.answered(finished)}
            </p>
          ) : null}

          <VocabularyList
            items={favorites}
            favorites={library.favorites}
            onToggleFavorite={library.toggleFavorite}
          />
        </>
      )}
    </section>
  )
}
