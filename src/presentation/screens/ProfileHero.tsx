import type { FormEvent } from 'react'
import { Pencil } from 'lucide-react'
import { profileInitials } from '../../domain/profile'
import { messages } from '../i18n'

interface ProfileHeroProps {
  profileName: string
  nameDraft: string
  nameSaved: boolean
  editingName: boolean
  languageName: string
  onDraftChange: (value: string) => void
  onSubmit: (event: FormEvent) => void
  onStartEditing: () => void
  onCancelEditing: () => void
  onClear: () => void
}

export function ProfileHero({
  profileName,
  nameDraft,
  nameSaved,
  editingName,
  languageName,
  onDraftChange,
  onSubmit,
  onStartEditing,
  onCancelEditing,
  onClear,
}: ProfileHeroProps) {
  return (
    <section className="panel profile-hero">
      <span className="profile-monogram" aria-hidden="true">
        {profileInitials(profileName)}
      </span>
      <div className="profile-hero-copy">
        <h2>{profileName || messages.profile.heroTitle(languageName)}</h2>
        <p>{messages.profile.heroHint}</p>
        {profileName && !editingName ? (
          <div className="profile-name-actions">
            <button type="button" className="button button-ghost" onClick={onStartEditing}>
              <Pencil size={14} aria-hidden="true" />
              {messages.profile.nameEdit}
            </button>
            <button type="button" className="button button-ghost" onClick={onClear}>
              {messages.profile.nameClear}
            </button>
          </div>
        ) : (
          <form className="profile-name-form" onSubmit={onSubmit}>
            <label className="filter-field">
              {messages.profile.nameLabel}
              <input
                type="text"
                value={nameDraft}
                onChange={(event) => onDraftChange(event.target.value)}
                placeholder={messages.profile.namePlaceholder}
                required
              />
            </label>
            <div className="profile-name-actions">
              <button
                type="submit"
                className="button button-primary"
                disabled={!nameDraft.trim() || nameDraft.trim() === profileName}
              >
                {messages.profile.nameSave}
              </button>
              {profileName ? (
                <button
                  type="button"
                  className="button button-ghost"
                  onClick={onCancelEditing}
                >
                  {messages.profile.nameCancel}
                </button>
              ) : null}
              {profileName ? (
                <button type="button" className="button button-ghost" onClick={onClear}>
                  {messages.profile.nameClear}
                </button>
              ) : null}
            </div>
          </form>
        )}
        {nameSaved ? <span className="settings-saved">{messages.profile.nameSaved}</span> : null}
      </div>
    </section>
  )
}
