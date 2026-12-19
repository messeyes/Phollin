import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Headphones, Plus } from 'lucide-react'
import { useServices } from '../../app/ServicesContext'
import {
  LISTENING_KINDS,
  type ListeningKind,
  type ListeningResource,
} from '../../domain/listening'
import { useLanguage } from '../language/LanguageContext'
import { messages } from '../i18n'
import { ListeningForm } from './ListeningForm'
import { ListeningCard } from './ListeningCard'

type Filter = 'all' | ListeningKind

export function ListeningScreen() {
  const { ports } = useServices()
  const listening = ports.listening
  const { language, config } = useLanguage()
  const [resources, setResources] = useState<ListeningResource[] | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [editing, setEditing] = useState<ListeningResource | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [status, setStatus] = useState<'saved' | 'failed' | null>(null)

  useEffect(() => {
    let active = true

    setResources(null)
    setEditing(null)
    listening.load(language)
      .then((loaded) => {
        if (active) setResources(loaded)
      })
      .catch(() => {
        if (active) setResources([])
      })

    return () => {
      active = false
    }
  }, [language, listening])

  const visible = useMemo(
    () =>
      resources === null
        ? []
        : resources.filter((item) => filter === 'all' || item.kind === filter),
    [resources, filter],
  )

  const reload = async () => {
    setResources(await listening.load(language))
  }

  const update = (patch: Partial<ListeningResource>) => {
    setEditing((current) => (current ? { ...current, ...patch } : current))
  }

  const openNew = () => {
    setEditing(listening.create(language))
    setConfirmId(null)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!editing) return

    const resource: ListeningResource = {
      ...editing,
      language,
      title: editing.title.trim(),
      description: editing.description.trim(),
      url: editing.url.trim(),
      source: editing.source.trim(),
    }

    if (!resource.title || !resource.url) return

    setStatus(null)
    try {
      await listening.save(resource)
      await reload()
      setEditing(null)
      setStatus('saved')
    } catch {
      setStatus('failed')
    }
  }

  const remove = async (id: string) => {
    setStatus(null)
    try {
      await listening.remove(id)
      await reload()
      setConfirmId(null)
      setStatus('saved')
    } catch {
      setStatus('failed')
    }
  }

  return (
    <section className="page">
      <header className="page-header">
        <h1>{messages.pages.listening.title}</h1>
        <p>{messages.pages.listening.description}</p>
      </header>

      <section className="panel listening-intro">
        <Headphones size={20} aria-hidden="true" />
        <p>{messages.listening.hint(config.namePt)}</p>
      </section>

      {status ? (
        <p className="panel listening-status" role="status">
          {status === 'saved' ? messages.listening.saved : messages.listening.failed}
        </p>
      ) : null}

      {editing ? (
        <ListeningForm
          editing={editing}
          levels={config.levels}
          isExisting={resources?.some((item) => item.id === editing.id) ?? false}
          onChange={update}
          onSubmit={submit}
          onCancel={() => setEditing(null)}
        />
      ) : (
        <button className="button button-primary" onClick={() => openNew()}>
          <Plus size={16} aria-hidden="true" />
          {messages.listening.add}
        </button>
      )}

      <div className="chip-row" role="group" aria-label={messages.listening.filterLabel}>
        <button
          type="button"
          className={`chip${filter === 'all' ? ' active' : ''}`}
          aria-pressed={filter === 'all'}
          onClick={() => setFilter('all')}
        >
          {messages.listening.filters.all}
        </button>
        {LISTENING_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            className={`chip${filter === kind ? ' active' : ''}`}
            aria-pressed={filter === kind}
            onClick={() => setFilter(kind)}
          >
            {messages.listening.kinds[kind]}
          </button>
        ))}
      </div>

      {resources === null ? (
        <p className="panel empty-note">{messages.dictionary.loading}</p>
      ) : visible.length === 0 ? (
        <p className="panel empty-note">{messages.listening.empty}</p>
      ) : (
        <ul className="listening-list">
          {visible.map((resource) => (
            <ListeningCard
              key={resource.id}
              resource={resource}
              confirming={confirmId === resource.id}
              onEdit={() => {
                setEditing(resource)
                setConfirmId(null)
              }}
              onToggleConfirm={() =>
                setConfirmId(confirmId === resource.id ? null : resource.id)
              }
              onRemove={() => void remove(resource.id)}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
