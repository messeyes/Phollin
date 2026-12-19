import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { CalendarDays, Flame, Languages, Repeat, Trophy } from 'lucide-react'
import { useServices } from '../../app/ServicesContext'
import { useLanguage } from '../language/LanguageContext'
import { LANGUAGE_LIST, type LanguageCode } from '../../domain/language/config'
import type { TranslationLanguage } from '../../domain/vocabulary'
import { useDictionaryStatus } from '../hooks/useDictionaryStatus'
import { useLibrary } from '../hooks/useLibrary'
import { useProgress } from '../hooks/useProgress'
import { parseLocalDate, toLocalDate, todayLocal } from '../../domain/dates'
import type { ReviewEvent } from '../../domain/review'
import type { LanguageLevel } from '../../domain/vocabulary'
import { messages } from '../i18n'
import {
  buildSessions,
  currentStreak,
  longestStreak,
  reviewsByDay,
} from '../../domain/study-rhythm/calendar'
import { usePlanner } from '../planner/usePlanner'
import { ProfileHero } from './ProfileHero'
import { ProfileLevelsPanel, ProfileLanguagesPanel, ProfileTotals } from './ProfileLevelsPanel'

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
  const services = useServices()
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

    Promise.all([
      services.ports.reviewLog.loadAll(),
      services.ports.profile.loadName(),
    ]).then(([loaded, name]) => {
      if (!active) return

      setEvents(loaded)
      setProfileName(name)
      setNameDraft(name)
      setNameReady(true)
    })

    return () => {
      active = false
    }
  }, [services])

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
      const totals = await services.dictionary.countByLevel(language, translationLanguage)
      const entries = await Promise.all(
        config.levels.map(async (level) => {
          const words = await services.ports.vocabulary.getStudyWords(language, level, translationLanguage)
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
    services,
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

    await services.profile.saveName(name)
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
    await services.profile.saveName('')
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

      <ProfileHero
        profileName={profileName}
        nameDraft={nameDraft}
        nameSaved={nameSaved}
        editingName={editingName}
        languageName={config.namePt}
        onDraftChange={(value) => {
          setNameDraft(value)
          setNameSaved(false)
        }}
        onSubmit={saveName}
        onStartEditing={startEditing}
        onCancelEditing={cancelEditing}
        onClear={clearName}
      />

      <div className="profile-stats">
        {stats.map(({ icon: Icon, value, label }) => (
          <div key={label} className="panel profile-stat">
            <Icon size={18} aria-hidden="true" />
            <strong>{value}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>

      <ProfileLanguagesPanel
        language={language}
        config={config}
        studiedLanguages={studiedLanguages}
      />

      <ProfileLevelsPanel levels={levels} />

      <ProfileTotals
        sessions={sessions.length}
        studyDays={planner.days.length}
        favorites={library.favorites.size}
      />
    </section>
  )
}
