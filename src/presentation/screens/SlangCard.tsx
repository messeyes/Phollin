import { Pencil, Trash2 } from 'lucide-react'
import type { LanguageCode } from '../../domain/language/config'
import type { SlangEntry } from '../../domain/slang'
import { messages } from '../i18n'
import { SpeakButton } from '../study/SpeakButton'
import type { LanguageVoice } from '../study/useLanguageVoice'

interface SlangCardProps {
  entry: SlangEntry
  language: LanguageCode
  voice: LanguageVoice
  confirming: boolean
  onEdit: () => void
  onToggleConfirm: () => void
  onRemove: () => void
}

export function SlangCard({
  entry,
  language,
  voice,
  confirming,
  onEdit,
  onToggleConfirm,
  onRemove,
}: SlangCardProps) {
  return (
    <li className="panel listening-card">
      <div className="listening-copy">
        <div className="listening-title-row">
          <h2>
            <span lang={entry.language ?? language}>{entry.expression}</span>
            {entry.reading ? (
              <span className="slang-reading" lang="ja">
                {' '}
                {entry.reading}
              </span>
            ) : null}
          </h2>
          <SpeakButton voice={voice} text={entry.reading || entry.expression} />
        </div>
        <p>{entry.meaning}</p>
        {entry.example ? <p className="muted small">{entry.example}</p> : null}

        {confirming ? (
          <div className="listening-confirm">
            <p>{messages.slang.confirmRemove(entry.expression)}</p>
            <div className="listening-form-actions">
              <button className="button button-primary" onClick={onRemove}>
                {messages.slang.remove}
              </button>
              <button className="button button-ghost" onClick={onToggleConfirm}>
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
          onClick={onEdit}
          aria-label={messages.slang.edit}
        >
          <Pencil size={17} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={onToggleConfirm}
          aria-label={messages.slang.remove}
          aria-pressed={confirming}
        >
          <Trash2 size={17} aria-hidden="true" />
        </button>
      </div>
    </li>
  )
}
