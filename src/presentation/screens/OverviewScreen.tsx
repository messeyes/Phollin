import { useEffect, useMemo, useRef, useState } from 'react'
import { Target } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useServices } from '../../app/ServicesContext'
import {
  DEFAULT_FLASHCARD_PREFERENCES,
  type FlashcardPreferences,
} from '../../domain/study/preferences'
import { useDictionaryStatus } from '../hooks/useDictionaryStatus'
import { useProgress } from '../hooks/useProgress'
import { parseLocalDate, todayLocal, type LocalDate } from '../../domain/dates'
import type { ReviewEvent } from '../../domain/review'
import type { VocabularyItem } from '../../domain/vocabulary'
import { messages } from '../i18n'
import {
  buildSessions,
  currentStreak,
  longestStreak,
  reviewsByDay,
} from '../../domain/study-rhythm/calendar'
import { buildForecast } from '../../domain/study-plan/planner'
import { usePlanner } from '../planner/usePlanner'
import { pickDirection, type SessionCard } from '../../domain/study/session'
import { StudySession, type StudyMode } from '../study/StudySession'
import { OverviewCalendar } from './OverviewCalendar'
import { OverviewStats } from './OverviewStats'
import { OverviewPractice } from './OverviewPractice'
import { useLanguageVoice } from '../study/useFrenchVoice'
import { useLanguage } from '../language/LanguageContext'
import type { LanguageCode } from '../../domain/language/config'
import type { TranslationLanguage } from '../../domain/vocabulary'

const text = messages.overview

export function OverviewScreen() {
  const [events, setEvents] = useState<ReviewEvent[] | null>(null)
  const [running, setRunning] = useState<{
    id: number
    mode: Extract<StudyMode, 'quiz' | 'free'>
    cards: SessionCard[]
    pool?: readonly VocabularyItem[]
  } | null>(null)
  const runId = useRef(0)
  const [summary, setSummary] = useState<{ mode: StudyMode; count: number } | null>(null)
  const [preferences, setPreferences] = useState<FlashcardPreferences>(
    DEFAULT_FLASHCARD_PREFERENCES,
  )
  const [practiceBusy, setPracticeBusy] = useState(false)
  const [rhythmLanguage, setRhythmLanguage] = useState<LanguageCode | 'ALL'>('ALL')
  const [estimatedSize, setEstimatedSize] = useState<number | null>(null)
  const services = useServices()
  const { language, config, preferences: appPreferences } = useLanguage()
  const dictionary = useDictionaryStatus(language)
  const progressState = useProgress()
  const planner = usePlanner()
  const voice = useLanguageVoice(language)
  const translationLanguage: TranslationLanguage =
    language === 'fr' ? 'pt' : appPreferences.translationLanguage
  const today = todayLocal()
  const [firstUse, setFirstUse] = useState<LocalDate | null>(null)

  useEffect(() => {
    let active = true
    services.rhythm.loadEvents().then((loaded) => {
      if (active) setEvents(loaded)
    })
    services.rhythm.loadFirstUse().then((value) => {
      if (active) setFirstUse(value)
    })
    return () => {
      active = false
    }
  }, [services])

  useEffect(() => {
    let active = true
    setRunning(null)
    setSummary(null)
    services.preferences.loadFlashcardPreferences(language).then((saved) => {
      if (active) setPreferences(saved)
    })
    return () => {
      active = false
    }
  }, [language, services])

  useEffect(() => {
    if (dictionary.installed || !dictionary.ready) return
    let active = true
    services.dictionary.estimateSize(language)
      .then((bytes) => {
        if (active) setEstimatedSize(bytes)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [dictionary.installed, dictionary.ready, language, services])

  const rhythmEvents = useMemo(
    () =>
      (events ?? []).filter(
        (event) => rhythmLanguage === 'ALL' || (event.language ?? 'fr') === rhythmLanguage,
      ),
    [events, rhythmLanguage],
  )

  const view = useMemo(() => {
    const byDay = reviewsByDay(rhythmEvents)
    const sessions = buildSessions(rhythmEvents)

    return {
      byDay,
      sessions,
      streak: currentStreak(byDay, today),
      best: longestStreak(byDay),
    }
  }, [rhythmEvents, today])

  if (!events || !firstUse || !progressState.ready || !planner.ready) {
    return (
      <section className="page">
        <header className="page-header">
          <h1>{messages.pages.overview.title}</h1>
          <p>{messages.pages.overview.description}</p>
        </header>
        <div className="panel placeholder-panel">{text.loading}</div>
      </section>
    )
  }

  const startPractice = async (mode: Extract<StudyMode, 'quiz' | 'free'>) => {
    if (!dictionary.installed || practiceBusy) return
    setPracticeBusy(true)
    try {
      const { pool, selected } = await services.study.startPracticeSession({
        language,
        level: preferences.level,
        translationLanguage,
        size: preferences.perSession,
      })
      const cards = selected.map((item) => ({ item, direction: pickDirection() }))
      setSummary(null)
      setRunning({ id: ++runId.current, mode, cards, pool })
    } finally {
      setPracticeBusy(false)
    }
  }

  if (running) {
    return (
      <StudySession
        key={running.id}
        mode={running.mode}
        cards={running.cards}
        pool={running.pool}
        voice={voice}
        level={preferences.level}
        onAnswer={(itemId, rating) => {
          progressState.record(itemId, rating, today, language)
        }}
        onActivity={() => void services.study.recordActivity(today)}
        onFinish={(count) => {
          setSummary({ mode: running.mode, count })
          setRunning(null)
        }}
        onExit={() => setRunning(null)}
        onRestart={() => startPractice(running.mode)}
      />
    )
  }

  const todayCards = planner.days.find((day) => day.date === today)?.cards ?? 0
  const goal = planner.settings.dailyGoal
  const goalMet = todayCards >= goal
  const goalPercent = Math.min(100, Math.round((todayCards / goal) * 100))
  const isStudyDay = planner.settings.studyWeekdays.includes(
    parseLocalDate(today).getDay(),
  )
  const overdue = buildForecast([...progressState.progress.values()], today, 1)[0]?.count ?? 0

  return (
    <section className="page">
      <header className="page-header">
        <h1>{messages.pages.overview.title}</h1>
        <p>{messages.pages.overview.description}</p>
      </header>

      <OverviewStats
        streak={view.streak}
        best={view.best}
        reviews={rhythmEvents.length}
        sessions={view.sessions.length}
      />

      {summary ? (
        <div className="panel vocab-status summary-row" role="status">
          <span>
            {summary.mode === 'free' ? messages.study.freeDone : messages.study.reviewDone} —{' '}
            {messages.study.answered(summary.count)}
          </span>
          <button className="secondary" onClick={() => setSummary(null)}>
            {messages.study.back}
          </button>
        </div>
      ) : null}

      <section className="panel today-plan" aria-labelledby="plan-title">
        <header className="panel-heading">
          <div>
            <h2 id="plan-title">{text.planTitle}</h2>
            <p>{text.planHint}</p>
          </div>
          <Target size={20} aria-hidden="true" />
        </header>

        <div className="plan-progress">
          <strong>{messages.planner.todayProgress(todayCards, goal)}</strong>
          <span>{goalMet ? messages.planner.goalMet : text.planRemaining(goal - todayCards)}</span>
        </div>
        <div className="progress-track" aria-hidden="true">
          <span style={{ width: `${goalPercent}%` }} />
        </div>
        <div className="plan-meta">
          <span>{isStudyDay ? text.studyDay : text.restDay}</span>
          <span>{messages.planner.overdueCards(overdue)}</span>
          <Link className="adjust-link" to="/settings">
            {text.adjust}
          </Link>
        </div>
      </section>

      <OverviewPractice
        ready={dictionary.ready}
        installed={dictionary.installed}
        languageName={config.namePt}
        estimatedSize={estimatedSize}
        busy={practiceBusy}
        onInstall={() => void dictionary.install()}
        onStart={startPractice}
      />

      <OverviewCalendar
        byDay={view.byDay}
        today={today}
        firstUse={firstUse}
        rhythmLanguage={rhythmLanguage}
        onRhythmLanguageChange={setRhythmLanguage}
      />
    </section>
  )
}
