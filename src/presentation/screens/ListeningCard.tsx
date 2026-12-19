import {
  ExternalLink,
  Film,
  Globe,
  Headphones,
  Music,
  Pencil,
  Play,
  Radio,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import type { ListeningKind, ListeningResource } from '../../domain/listening'
import { messages } from '../i18n'

const KIND_ICONS: Record<ListeningKind, LucideIcon> = {
  youtube: Play,
  podcast: Headphones,
  site: Globe,
  music: Music,
  radio: Radio,
  series: Film,
}

interface ListeningCardProps {
  resource: ListeningResource
  confirming: boolean
  onEdit: () => void
  onToggleConfirm: () => void
  onRemove: () => void
}

export function ListeningCard({
  resource,
  confirming,
  onEdit,
  onToggleConfirm,
  onRemove,
}: ListeningCardProps) {
  const Icon = KIND_ICONS[resource.kind]
  return (
    <li className="panel listening-card">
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
        {confirming ? (
          <div className="listening-confirm">
            <p>{messages.listening.confirmRemove(resource.title)}</p>
            <p className="muted small">{messages.listening.removeHint}</p>
            <div className="listening-form-actions">
              <button className="button button-primary" onClick={onRemove}>
                {messages.listening.remove}
              </button>
              <button className="button button-ghost" onClick={onToggleConfirm}>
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
          onClick={onEdit}
          aria-label={messages.listening.edit}
        >
          <Pencil size={17} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={onToggleConfirm}
          aria-label={messages.listening.remove}
          aria-pressed={confirming}
        >
          <Trash2 size={17} aria-hidden="true" />
        </button>
      </div>
    </li>
  )
}
