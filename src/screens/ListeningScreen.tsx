import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  ExternalLink,
  Film,
  Globe,
  Headphones,
  Music,
  Pencil,
  Play,
  Plus,
  Radio,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import {
  loadListeningResources,
  newListeningResource,
  removeListeningResource,
  saveListeningResource,
} from '../infrastructure/storage/listening-store'
import {
  LISTENING_KINDS,
  type ListeningKind,
  type ListeningResource,
} from '../domain/listening'
import type { Level } from '../domain/vocabulary'
import { useLanguage } from '../presentation/language/LanguageContext'
import { messages } from '../i18n'

type Filter = 'all' | ListeningKind

const KIND_ICONS: Record<ListeningKind, LucideIcon> = {
  youtube: Play,
  podcast: Headphones,
  site: Globe,
  music: Music,
  radio: Radio,
  series: Film,
}

export function ListeningScreen() {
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
    loadListeningResources(language)
      .then((loaded) => {
        if (active) setResources(loaded)
      })
      .catch(() => {
        if (active) setResources([])
      })

    return () => {
      active = false
    }
  }, [language])

  const visible = useMemo(
    () =>
      resources === null
        ? []
        : resources.filter((item) => filter === 'all' || item.kind === filter),
    [resources, filter],
  )

  const reload = async () => {
    setResources(await loadListeningResources(language))
  }

  const update = (patch: Partial<ListeningResource>) => {
    setEditing((current) => (current ? { ...current, ...patch } : current))
  }

  const openNew = () => {
    setEditing(newListeningResource(language))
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
      await saveListeningResource(resource)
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
      await removeListeningResource(id)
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
        <form className="panel listening-form" onSubmit={submit}>
          <h2>
            {resources?.some((item) => item.id === editing.id)
              ? messages.listening.formEdit
              : messages.listening.formNew}
          </h2>

          <div className="listening-form-grid">
            <label className="filter-field">
              {messages.listening.title}
              <input
                type="text"
                required
                value={editing.title}
                onChange={(event) => update({ title: event.target.value })}
              />
            </label>

            <label className="filter-field">
              {messages.listening.kind}
              <select
                value={editing.kind}
                onChange={(event) =>
                  update({ kind: event.target.value as ListeningKind })
                }
              >
                {LISTENING_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {messages.listening.kinds[kind]}
                  </option>
                ))}
              </select>
            </label>

            <label className="filter-field">
              {messages.listening.level}
              <select
                value={editing.level}
                onChange={(event) => update({ level: event.target.value as Level })}
              >
                {config.levels.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </label>

            <label className="filter-field">
              {messages.listening.source}
              <input
                type="text"
                value={editing.source}
                onChange={(event) => update({ source: event.target.value })}
              />
            </label>

            <label className="filter-field listening-field-wide">
              {messages.listening.url}
              <input
                type="url"
                required
                value={editing.url}
                onChange={(event) => update({ url: event.target.value })}
              />
            </label>

            <label className="filter-field listening-field-wide">
              {messages.listening.description}
              <textarea
                value={editing.description}
                onChange={(event) => update({ description: event.target.value })}
              />
            </label>
          </div>

          <div className="listening-form-actions">
            <button className="button button-primary" type="submit">
              {messages.listening.save}
            </button>
            <button
              className="button button-ghost"
              type="button"
              onClick={() => setEditing(null)}
            >
              {messages.listening.cancel}
            </button>
          </div>
        </form>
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
          {visible.map((resource) => {
            const Icon = KIND_ICONS[resource.kind]

            return (
              <li key={resource.id} className="panel listening-card">
                <span className="listening-icon">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <div className="listening-copy">
                  <div className="listening-title-row">
                    <h2>{resource.title}</h2>
                    <span className="level-pill">{resource.level}</span>
                  </div>
                  {resource.description ? <p>{resource.description}</p> : null}
                  <p className="listening-meta">
                    {messages.listening.kinds[resource.kind]}
                    {resource.source ? ` · ${resource.source}` : ''}
                  </p>

                  {confirmId === resource.id ? (
                    <div className="listening-confirm">
                      <p>{messages.listening.confirmRemove(resource.title)}</p>
                      <p className="muted small">{messages.listening.removeHint}</p>
                      <div className="listening-form-actions">
                        <button
                          className="button button-primary"
                          onClick={() => void remove(resource.id)}
                        >
                          {messages.listening.remove}
                        </button>
                        <button
                          className="button button-ghost"
                          onClick={() => setConfirmId(null)}
                        >
                          {messages.listening.cancelRemove}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="listening-actions">
                  <a
                    className="listening-link"
                    href={resource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {messages.listening.open}
                    <ExternalLink size={14} aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => {
                      setEditing(resource)
                      setConfirmId(null)
                    }}
                    aria-label={messages.listening.edit}
                  >
                    <Pencil size={17} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() =>
                      setConfirmId(confirmId === resource.id ? null : resource.id)
                    }
                    aria-label={messages.listening.remove}
                    aria-pressed={confirmId === resource.id}
                  >
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
