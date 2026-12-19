import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { CalendarDays, Flame, Languages, Pencil, Repeat, Trophy } from 'lucide-react'
import {
  loadProfileName,
  profileInitials,
  saveProfileName,
} from '../infrastructure/storage/profile-name'
import { loadReviewEvents } from '../infrastructure/storage/review-events'
import { vocabularyService } from '../infrastructure/storage/vocabulary-service'
import { useLanguage } from '../presentation/language/LanguageContext'
import { LANGUAGE_LIST, type LanguageCode } from '../domain/language/config'
import type { TranslationLanguage } from '../domain/vocabulary'
import { useDictionaryStatus } from '../presentation/hooks/useDictionaryStatus'
import { useLibrary } from '../presentation/hooks/useLibrary'
import { useProgress } from '../presentation/hooks/useProgress'
import { parseLocalDate, toLocalDate, todayLocal } from '../domain/dates'
import type { ReviewEvent } from '../domain/review'
import type { LanguageLevel } from '../domain/vocabulary'
import { messages } from '../i18n'
import {
  buildSessions,
  currentStreak,
  longestStreak,
  reviewsByDay,
} from '../domain/study-rhythm/calendar'
import { usePlanner } from '../planner/usePlanner'

function levelLabel(level: LanguageLevel): string {
  return level
}

function eventLanguage(event: ReviewEvent): LanguageCode {
  return event.language ?? 'fr'
}

function wordLanguage(wordId: string): LanguageCode {
  if (wordId.startsWith('en:')) return 'en'
  if (wordId.startsWith('ja:')) return 'ja'
  return 'fr'
}

function formatDate(value: string): string {
  return parseLocalDate(value).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

interface LevelEntry {
  level: LanguageLevel
  started: number
  total: number
  percent: number
}

export function ProfileScreen() {
  const library = useLibrary()
  const { progress, ready } = useProgress()
  const planner = usePlanner()
  const { language, config, preferences: appPreferences } = useLanguage()
  const translationLanguage: TranslationLanguage =
    language === 'fr' ? 'pt' : appPreferences.translationLanguage
  const dictionary = useDictionaryStatus(language)
  const [levelData, setLevelData] = useState<LevelEntry[]>([])
  const [events, setEvents] = useState<ReviewEvent[] | null>(null)
  const [profileName, setProfileName] = useState('')
  const [nameDraft, setNameDraft] = useState('')
  const [nameReady, setNameReady] = useState(false)
  const [nameSaved, setNameSaved] = useState(false)
  const [editingName, setEditingName] = useState(false)

  useEffect(() => {
    let active = true

    Promise.all([loadReviewEvents(), loadProfileName()]).then(([loaded, name]) => {
      if (!active) return

      setEvents(loaded)
      setProfileName(name)
      setNameDraft(name)
      setNameReady(true)
    })

    return () => {
      active = false
    }
  }, [])

  const today = todayLocal()
  const languageEvents = useMemo(
    () => (events ?? []).filter((event) => eventLanguage(event) === language),
    [events, language],
  )
  const counts = useMemo(() => reviewsByDay(languageEvents), [languageEvents])
  const sessions = useMemo(() => buildSessions(languageEvents), [languageEvents])
  useEffect(() => {
    if (!dictionary.ready || !dictionary.installed) return
    let active = true

    ;(async () => {
      const totals = await vocabularyService.countByLevel(language, translationLanguage)
      const entries = await Promise.all(
        config.levels.map(async (level) => {
          const words = await vocabularyService.getStudyWords(language, level, translationLanguage)
          const total = totals[level]
          const responded = words.reduce(
            (count, word) => count + (progress.has(word.id) ? 1 : 0),
            0,
          )
          const started = Math.min(responded, total)
          const percent =
            total === 0
              ? 0
              : Math.min(100, Math.max(started > 0 ? 2 : 0, Math.round((started / total) * 100)))
          return { level, started, total, percent }
        }),
      )
      if (active) setLevelData(entries)
    })()

    return () => {
      active = false
    }
  }, [
    dictionary.ready,
    dictionary.installed,
    dictionary.download.phase,
    dictionary.download.version,
    dictionary.download.completedChunks,
    progress,
    language,
    translationLanguage,
    config.levels,
  ])

  const levels = useMemo(() => levelData.filter((entry) => entry.total > 0), [levelData])
  const studiedLevel = levels.find((entry) => entry.started > 0)?.level ?? config.levels[0]
  const startedOn =
    events && events.length > 0
      ? toLocalDate(new Date(events[0].at))
      : planner.days[0]?.date
  const streak = currentStreak(counts, today)
  const best = longestStreak(counts)
  const activeWords = [...progress.keys()].filter(
    (id) => wordLanguage(id) === language,
  ).length
  const studiedLanguages = LANGUAGE_LIST.filter(
    (item) =>
      item.id === language ||
      (events ?? []).some((event) => eventLanguage(event) === item.id) ||
      [...progress.keys()].some((id) => wordLanguage(id) === item.id),
  )

  const saveName = async (event: FormEvent) => {
    event.preventDefault()
    const name = nameDraft.trim()
    if (!name) return

    await saveProfileName(name)
    setProfileName(name)
    setNameDraft(name)
    setNameSaved(true)
    setEditingName(false)
  }

  const startEditing = () => {
    setNameDraft(profileName)
    setNameSaved(false)
    setEditingName(true)
  }

  const cancelEditing = () => {
    setNameDraft(profileName)
    setNameSaved(false)
    setEditingName(false)
  }

  const clearName = async () => {
    await saveProfileName('')
    setProfileName('')
    setNameDraft('')
    setNameSaved(false)
    setEditingName(false)
  }

  if (!library.ready || !ready || !planner.ready || events === null || !nameReady) {
    return (
      <section className="page">
        <header className="page-header">
          <h1>{messages.pages.profile.title}</h1>
          <p>{messages.pages.profile.description}</p>
        </header>
        <p className="panel empty-note">{messages.profile.loading}</p>
      </section>
    )
  }

  const stats = [
    {
      icon: Languages,
      value: studiedLevel,
      label: messages.profile.level,
    },
    {
      icon: CalendarDays,
      value: startedOn ? formatDate(startedOn) : '—',
      label: messages.profile.started,
    },
    {
      icon: Repeat,
      value: activeWords,
      label: messages.profile.words,
    },
    {
      icon: Trophy,
      value: languageEvents.length,
      label: messages.profile.reviews,
    },
    {
      icon: Flame,
      value: `${streak} · ${best}`,
      label: messages.profile.streak,
    },
  ]

  return (
    <section className="page">
      <header className="page-header">
        <h1>{messages.pages.profile.title}</h1>
        <p>{messages.pages.profile.description}</p>
      </header>

      <section className="panel profile-hero">
        <span className="profile-monogram" aria-hidden="true">
          {profileInitials(profileName)}
        </span>
        <div className="profile-hero-copy">
          <h2>{profileName || messages.profile.heroTitle(config.namePt)}</h2>
          <p>{messages.profile.heroHint}</p>
          {profileName && !editingName ? (
            <div className="profile-name-actions">
              <button type="button" className="button button-ghost" onClick={startEditing}>
                <Pencil size={14} aria-hidden="true" />
                {messages.profile.nameEdit}
              </button>
              <button type="button" className="button button-ghost" onClick={clearName}>
                {messages.profile.nameClear}
              </button>
            </div>
          ) : (
            <form className="profile-name-form" onSubmit={saveName}>
              <label className="filter-field">
                {messages.profile.nameLabel}
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(event) => {
                    setNameDraft(event.target.value)
                    setNameSaved(false)
                  }}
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
                    onClick={cancelEditing}
                  >
                    {messages.profile.nameCancel}
                  </button>
                ) : null}
                {profileName ? (
                  <button type="button" className="button button-ghost" onClick={clearName}>
                    {messages.profile.nameClear}
                  </button>
                ) : null}
              </div>
            </form>
          )}
          {nameSaved ? <span className="settings-saved">{messages.profile.nameSaved}</span> : null}
        </div>
      </section>

      <div className="profile-stats">
        {stats.map(({ icon: Icon, value, label }) => (
          <div key={label} className="panel profile-stat">
            <Icon size={18} aria-hidden="true" />
            <strong>{value}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>{messages.profile.studiedLanguages}</h2>
            <p>{messages.profile.activeLanguage}: {config.namePt}</p>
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
              <span className="level-name">{levelLabel(entry.level)}</span>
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

      <div className="profile-totals">
        <div className="panel">
          <strong>{sessions.length}</strong>
          <span>{messages.profile.sessions}</span>
        </div>
        <div className="panel">
          <strong>{planner.days.length}</strong>
          <span>{messages.profile.studyDays}</span>
        </div>
        <div className="panel">
          <strong>{library.favorites.size}</strong>
          <span>{messages.profile.favorites}</span>
        </div>
      </div>
    </section>
  )
}
