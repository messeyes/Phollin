import type { FormEvent } from 'react'
import type { SlangEntry } from '../../domain/slang'
import { messages } from '../i18n'

interface SlangFormProps {
  editing: SlangEntry
  supportsReading: boolean
  isExisting: boolean
  onChange: (patch: Partial<SlangEntry>) => void
  onSubmit: (event: FormEvent) => void
  onCancel: () => void
}

export function SlangForm({
  editing,
  supportsReading,
  isExisting,
  onChange,
  onSubmit,
  onCancel,
}: SlangFormProps) {
  return (
    <form className="panel listening-form" onSubmit={onSubmit}>
      <h2>{isExisting ? messages.slang.formEdit : messages.slang.formNew}</h2>
      <div className="listening-form-grid">
        <label className="filter-field">
          {messages.slang.expression}
          <input
            type="text"
            required
            value={editing.expression}
            onChange={(event) => onChange({ expression: event.target.value })}
          />
        </label>
        {supportsReading ? (
          <label className="filter-field">
            {messages.slang.reading}
            <input
              type="text"
              value={editing.reading ?? ''}
              onChange={(event) => onChange({ reading: event.target.value })}
            />
          </label>
        ) : null}
        <label className="filter-field">
          {messages.slang.meaning}
          <input
            type="text"
            required
            value={editing.meaning}
            onChange={(event) => onChange({ meaning: event.target.value })}
          />
        </label>
        <label className="filter-field listening-field-wide">
          {messages.slang.example}
          <textarea
            value={editing.example ?? ''}
            onChange={(event) => onChange({ example: event.target.value })}
          />
        </label>
      </div>
      <div className="listening-form-actions">
        <button className="button button-primary" type="submit">
          {messages.slang.save}
        </button>
        <button className="button button-ghost" type="button" onClick={onCancel}>
          {messages.slang.cancel}
        </button>
      </div>
    </form>
  )
}
