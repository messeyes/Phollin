import { useState } from 'react'
import { ExternalLink, Film, Headphones, Play, Radio } from 'lucide-react'
import { LISTENING_RESOURCES } from '../data/listening'
import { LISTENING_KINDS, type ListeningKind } from '../domain/listening'
import { messages } from '../i18n'

type Filter = 'all' | ListeningKind

const ICONS = {
  podcast: Headphones,
  video: Play,
  radio: Radio,
  series: Film,
}

export function ListeningScreen() {
  const [filter, setFilter] = useState<Filter>('all')
  const resources = LISTENING_RESOURCES.filter(
    (resource) => filter === 'all' || resource.kind === filter,
  )

  return (
    <section className="page">
      <header className="page-header">
        <h1>{messages.pages.listening.title}</h1>
        <p>{messages.pages.listening.description}</p>
      </header>

      <section className="panel listening-intro">
        <Headphones size={20} aria-hidden="true" />
        <p>{messages.listening.hint}</p>
      </section>

      <div className="chip-row" role="group" aria-label={messages.listening.filterLabel}>
        <button
          type="button"
          className={`chip${filter === 'all' ? ' active' : ''}`}
          onClick={() => setFilter('all')}
          aria-pressed={filter === 'all'}
        >
          {messages.listening.filters.all}
        </button>
        {LISTENING_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            className={`chip${filter === kind ? ' active' : ''}`}
            onClick={() => setFilter(kind)}
            aria-pressed={filter === kind}
          >
            {messages.listening.kinds[kind]}
          </button>
        ))}
      </div>

      <ul className="listening-list">
        {resources.map((resource) => {
          const Icon = ICONS[resource.kind]

          return (
            <li key={resource.id} className="panel listening-card">
              <span className="listening-icon">
                <Icon size={20} aria-hidden="true" />
              </span>
              <div className="listening-copy">
                <div className="listening-title-row">
                  <h2>{resource.title}</h2>
                  <span className="register-pill">{resource.level}</span>
                </div>
                <p>{resource.description}</p>
                <div className="vocab-meta">
                  <span>{resource.source}</span>
                  <span>{messages.listening.kinds[resource.kind]}</span>
                </div>
              </div>
              <a
                className="primary listening-link"
                href={resource.url}
                target="_blank"
                rel="noreferrer"
              >
                {messages.listening.open}
                <ExternalLink size={15} aria-hidden="true" />
              </a>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
