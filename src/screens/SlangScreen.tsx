import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { MessageCircle, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import {
  loadSlangEntries,
  newSlangEntry,
  removeSlangEntry,
  saveSlangEntry,
} from '../data/slang-store'
import type { SlangEntry } from '../domain/slang'
import { messages } from '../i18n'

function matches(entry: SlangEntry, query: string): boolean {
  const term = query.trim().toLocaleLowerCase('fr')
  if (!term) return true

  return [entry.expression, entry.meaning, entry.example ?? ''].some((value) =>
    value.toLocaleLowerCase('fr').includes(term),
  )
}

export function SlangScreen() {
  const [entries, setEntries] = useState<SlangEntry[] | null>(null)
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<SlangEntry | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [status, setStatus] = useState<'saved' | 'failed' | null>(null)

  useEffect(() => {
    let active = true

    loadSlangEntries()
      .then((loaded) => {
        if (active) setEntries(loaded)
      })
      .catch(() => {
        if (active) setEntries([])
      })

    return () => {
      active = false
    }
  }, [])

  const visible = useMemo(
    () => (entries ?? []).filter((entry) => matches(entry, query)),
    [entries, query],
  )

  const update = (patch: Partial<SlangEntry>) => {
    setEditing((current) => (current ? { ...current, ...patch } : current))
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!editing) return

    const entry: SlangEntry = {
      ...editing,
      expression: editing.expression.trim(),
      meaning: editing.meaning.trim(),
      example: editing.example?.trim() || undefined,
    }
    if (!entry.expression || !entry.meaning) return

    setStatus(null)
    try {
      await saveSlangEntry(entry)
      setEntries(await loadSlangEntries())
      setEditing(null)
      setStatus('saved')
    } catch {
      setStatus('failed')
    }
  }

  const remove = async (id: string) => {
    setStatus(null)
    try {
      await removeSlangEntry(id)
      setEntries(await loadSlangEntries())
      setConfirmId(null)
      setStatus('saved')
    } catch {
      setStatus('failed')
    }
  }

  return (
    <section className="page">
      <header className="page-header">
        <h1>{messages.pages.slang.title}</h1>
        <p>{messages.pages.slang.description}</p>
      </header>

      <section className="panel slang-intro">
        <MessageCircle size={20} aria-hidden="true" />
        <p>{messages.slang.hint}</p>
      </section>

      {status ? (
        <p className="panel listening-status" role="status">
          {status === 'saved' ? messages.slang.saved : messages.slang.failed}
        </p>
      ) : null}

      {editing ? (
        <form className="panel listening-form" onSubmit={submit}>
          <h2>
            {entries?.some((item) => item.id === editing.id)
              ? messages.slang.formEdit
              : messages.slang.formNew}
          </h2>

          <div className="listening-form-grid">
            <label className="filter-field">
              {messages.slang.expression}
              <input
                type="text"
                required
                value={editing.expression}
                onChange={(event) => update({ expression: event.target.value })}
              />
            </label>

            <label className="filter-field">
              {messages.slang.meaning}
              <input
                type="text"
                required
                value={editing.meaning}
                onChange={(event) => update({ meaning: event.target.value })}
              />
            </label>

            <label className="filter-field listening-field-wide">
              {messages.slang.example}
              <textarea
                value={editing.example ?? ''}
                onChange={(event) => update({ example: event.target.value })}
              />
            </label>
          </div>

          <div className="listening-form-actions">
            <button className="button button-primary" type="submit">
              {messages.slang.save}
            </button>
            <button
              className="button button-ghost"
              type="button"
              onClick={() => setEditing(null)}
            >
              {messages.slang.cancel}
            </button>
          </div>
        </form>
      ) : (
        <button
          className="button button-primary"
          onClick={() => {
            setEditing(newSlangEntry())
            setConfirmId(null)
          }}
        >
          <Plus size={16} aria-hidden="true" />
          {messages.slang.add}
        </button>
      )}

      <section className="panel vocab-toolbar">
        <label className="search-field">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={messages.slang.searchPlaceholder}
            aria-label={messages.slang.searchPlaceholder}
          />
        </label>
        <div className="vocab-results">
          <span>{messages.slang.results(visible.length)}</span>
        </div>
      </section>

      {entries === null ? (
        <p className="panel empty-note">{messages.dictionary.loading}</p>
      ) : visible.length === 0 ? (
        <p className="panel empty-note">{messages.slang.empty}</p>
      ) : (
        <ul className="listening-list">
          {visible.map((entry) => (
            <li key={entry.id} className="panel listening-card">
              <div className="listening-copy">
                <div className="listening-title-row">
                  <h2>{entry.expression}</h2>
                </div>
                <p>{entry.meaning}</p>
                {entry.example ? <p className="muted small">{entry.example}</p> : null}

                {confirmId === entry.id ? (
                  <div className="listening-confirm">
                    <p>{messages.slang.confirmRemove(entry.expression)}</p>
                    <div className="listening-form-actions">
                      <button
                        className="button button-primary"
                        onClick={() => void remove(entry.id)}
                      >
                        {messages.slang.remove}
                      </button>
                      <button
                        className="button button-ghost"
                        onClick={() => setConfirmId(null)}
                      >
                        {messages.slang.cancelRemove}
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="listening-actions">
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => {
                    setEditing(entry)
                    setConfirmId(null)
                  }}
                  aria-label={messages.slang.edit}
                >
                  <Pencil size={17} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => setConfirmId(confirmId === entry.id ? null : entry.id)}
                  aria-label={messages.slang.remove}
                  aria-pressed={confirmId === entry.id}
                >
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
