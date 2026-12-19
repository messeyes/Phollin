import type { FormEvent } from 'react'
import { LISTENING_KINDS, type ListeningKind, type ListeningResource } from '../../domain/listening'
import type { LanguageLevel } from '../../domain/vocabulary'
import { messages } from '../i18n'

interface ListeningFormProps {
  editing: ListeningResource
  levels: readonly LanguageLevel[]
  isExisting: boolean
  onChange: (patch: Partial<ListeningResource>) => void
  onSubmit: (event: FormEvent) => void
  onCancel: () => void
}

export function ListeningForm({
  editing,
  levels,
  isExisting,
  onChange,
  onSubmit,
  onCancel,
}: ListeningFormProps) {
  return (
    <form className="panel listening-form" onSubmit={onSubmit}>
      <h2>
        {isExisting ? messages.listening.formEdit : messages.listening.formNew}
      </h2>
      <div className="listening-form-grid">
        <label className="filter-field">
          {messages.listening.title}
          <input
            type="text"
            required
            value={editing.title}
            onChange={(event) => onChange({ title: event.target.value })}
          />
        </label>
        <label className="filter-field">
          {messages.listening.kind}
          <select
            value={editing.kind}
            onChange={(event) => onChange({ kind: event.target.value as ListeningKind })}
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
            onChange={(event) =>
              onChange({ level: event.target.value as ListeningResource['level'] })
            }
          >
            {levels.map((level) => (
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
            onChange={(event) => onChange({ source: event.target.value })}
          />
        </label>
        <label className="filter-field listening-field-wide">
          {messages.listening.url}
          <input
            type="url"
            required
            value={editing.url}
            onChange={(event) => onChange({ url: event.target.value })}
          />
        </label>
        <label className="filter-field listening-field-wide">
          {messages.listening.description}
          <textarea
            value={editing.description}
            onChange={(event) => onChange({ description: event.target.value })}
          />
        </label>
      </div>
      <div className="listening-form-actions">
        <button className="button button-primary" type="submit">
          {messages.listening.save}
        </button>
        <button className="button button-ghost" type="button" onClick={onCancel}>
          {messages.listening.cancel}
        </button>
      </div>
    </form>
  )
}
