import { useState } from 'react'
import { messages } from '../i18n'
import { useLibrary } from '../hooks/useLibrary'
import { DictionarySearchTab } from './DictionarySearchTab'
import { DictionaryTextTab } from './DictionaryTextTab'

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
        <DictionarySearchTab
          favorites={library.favorites}
          onToggleDictionaryFavorite={library.toggleDictionaryFavorite}
        />
      ) : (
        <DictionaryTextTab vocabulary={library.vocabulary} onAddWords={library.addWords} />
      )}
    </section>
  )
}
