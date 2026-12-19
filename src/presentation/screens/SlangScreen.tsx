import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { MessageCircle, Plus, Search } from 'lucide-react'
import { normalizeWiktionaryWord } from '../../domain/dictionary/normalize'
import { useLanguage } from '../language/LanguageContext'
import type { LanguageCode } from '../../domain/language/config'
import { useLanguageVoice } from '../study/useFrenchVoice'
import { useServices } from '../../app/ServicesContext'
import type { SlangEntry } from '../../domain/slang'
import { messages } from '../i18n'
import { SlangForm } from './SlangForm'
import { SlangCard } from './SlangCard'

function matches(entry: SlangEntry, query: string, language: LanguageCode): boolean {
  const term = normalizeWiktionaryWord(query, language)
  if (!term) return true

  return [entry.expression, entry.reading ?? '', entry.meaning, entry.example ?? ''].some((value) =>
    normalizeWiktionaryWord(value, language).includes(term),
  )
}

export function SlangScreen() {
  const { ports } = useServices()
  const slang = ports.slang
  const { language, config } = useLanguage()
  const voice = useLanguageVoice(language)
  const [entries, setEntries] = useState<SlangEntry[] | null>(null)
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<SlangEntry | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [status, setStatus] = useState<'saved' | 'failed' | null>(null)

  useEffect(() => {
    let active = true

    setEntries(null)
    setEditing(null)
    slang.load(language)
      .then((loaded) => {
        if (active) setEntries(loaded)
      })
      .catch(() => {
        if (active) setEntries([])
      })

    return () => {
      active = false
    }
  }, [language, slang])

  const visible = useMemo(
    () => (entries ?? []).filter((entry) => matches(entry, query, language)),
    [entries, query, language],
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
      reading: editing.reading?.trim() || undefined,
      language,
    }
    if (!entry.expression || !entry.meaning) return

    setStatus(null)
    try {
      await slang.save(entry)
      setEntries(await slang.load(language))
      setEditing(null)
      setStatus('saved')
    } catch {
      setStatus('failed')
    }
  }

  const remove = async (id: string) => {
    setStatus(null)
    try {
      await slang.remove(id)
      setEntries(await slang.load(language))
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
        <SlangForm
          editing={editing}
          supportsReading={config.supportsReading}
          isExisting={entries?.some((item) => item.id === editing.id) ?? false}
          onChange={update}
          onSubmit={submit}
          onCancel={() => setEditing(null)}
        />
      ) : (
        <button
          className="button button-primary"
          onClick={() => {
            setEditing(slang.create(language))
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
            <SlangCard
              key={entry.id}
              entry={entry}
              language={language}
              voice={voice}
              confirming={confirmId === entry.id}
              onEdit={() => {
                setEditing(entry)
                setConfirmId(null)
              }}
              onToggleConfirm={() => setConfirmId(confirmId === entry.id ? null : entry.id)}
              onRemove={() => void remove(entry.id)}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
