import type { LanguageConfig } from '../../domain/language/config'
import type { LanguageLevel } from '../../domain/vocabulary'
import { messages } from '../i18n'

interface LevelEntry {
  level: LanguageLevel
  started: number
  total: number
  percent: number
}

export function ProfileLanguagesPanel({
  language,
  config,
  studiedLanguages,
}: {
  language: LanguageConfig['id']
  config: LanguageConfig
  studiedLanguages: readonly LanguageConfig[]
}) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>{messages.profile.studiedLanguages}</h2>
          <p>
            {messages.profile.activeLanguage}: {config.namePt}
          </p>
        </div>
      </div>
      <div className="profile-languages">
        {studiedLanguages.map((item) => (
          <span
            key={item.id}
            className={`language-chip${item.id === language ? ' is-active' : ''}`}
          >
            {item.namePt}
            {item.id === language ? ` · ${messages.profile.activeBadge}` : ''}
          </span>
        ))}
      </div>
    </section>
  )
}

export function ProfileLevelsPanel({ levels }: { levels: readonly LevelEntry[] }) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>{messages.profile.levelsTitle}</h2>
          <p>{messages.profile.levelsHint}</p>
        </div>
      </div>
      <div className="level-list">
        {levels.map((entry) => (
          <div className="level-row" key={entry.level}>
            <span className="level-name">{entry.level}</span>
            <span className="level-bar">
              <span className="level-fill" style={{ width: `${entry.percent}%` }} />
            </span>
            <span className="level-count">
              {messages.planner.levelCount(entry.started, entry.total)}
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}

export function ProfileTotals({
  sessions,
  studyDays,
  favorites,
}: {
  sessions: number
  studyDays: number
  favorites: number
}) {
  return (
    <div className="profile-totals">
      <div className="panel">
        <strong>{sessions}</strong>
        <span>{messages.profile.sessions}</span>
      </div>
      <div className="panel">
        <strong>{studyDays}</strong>
        <span>{messages.profile.studyDays}</span>
      </div>
      <div className="panel">
        <strong>{favorites}</strong>
        <span>{messages.profile.favorites}</span>
      </div>
    </div>
  )
}

