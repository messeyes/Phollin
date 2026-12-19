import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Flame,
  Layers,
  Repeat,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { loadFirstUseAt } from '../infrastructure/storage/first-use'
import {
  DEFAULT_FLASHCARD_PREFERENCES,
  loadFlashcardPreferences,
  type FlashcardPreferences,
} from '../infrastructure/storage/flashcard-preferences'
import { buildFreshWords } from '../infrastructure/storage/seen-words'
import { useDictionaryStatus } from '../presentation/hooks/useDictionaryStatus'
import { estimateDictionarySize } from '../infrastructure/storage/dictionary-store'
import { formatDictionarySize } from '../presentation/hooks/useDictionaryInstall'
import { vocabularyService } from '../infrastructure/storage/vocabulary-service'
import { recordStudyActivity } from '../infrastructure/storage/planner-store'
import { loadReviewEvents, logReview } from '../infrastructure/storage/review-events'
import { useProgress } from '../presentation/hooks/useProgress'
import { parseLocalDate, todayLocal, type LocalDate } from '../domain/dates'
import type { ReviewEvent } from '../domain/review'
import type { VocabularyItem } from '../domain/vocabulary'
import { messages } from '../i18n'
import {
  addMonths,
  buildMonthCalendar,
  buildSessions,
  canGoToNextMonth,
  canGoToPreviousMonth,
  currentStreak,
  longestStreak,
  monthKey,
  reviewsByDay,
  type CalendarDay,
} from '../domain/study-rhythm/calendar'
import { buildForecast } from '../domain/study-plan/planner'
import { usePlanner } from '../planner/usePlanner'
import { pickDirection, type SessionCard } from '../domain/study/session'
import { StudySession, type StudyMode } from '../study/StudySession'
import { useLanguageVoice } from '../study/useFrenchVoice'
import { useLanguage } from '../presentation/language/LanguageContext'
import { LANGUAGE_LIST, type LanguageCode } from '../domain/language/config'
import type { TranslationLanguage } from '../domain/vocabulary'

const text = messages.overview

export function OverviewScreen() {
  const [events, setEvents] = useState<ReviewEvent[] | null>(null)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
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
  const { language, config, preferences: appPreferences } = useLanguage()
  const dictionary = useDictionaryStatus(language)
  const progressState = useProgress()
  const planner = usePlanner()
  const voice = useLanguageVoice(language)
  const translationLanguage: TranslationLanguage =
    language === 'fr' ? 'pt' : appPreferences.translationLanguage
  const today = todayLocal()
  const [month, setMonth] = useState(() => monthKey(today))
  const [firstUse, setFirstUse] = useState<LocalDate | null>(null)

  useEffect(() => {
    let active = true
    loadReviewEvents().then((loaded) => {
      if (active) setEvents(loaded)
    })
    loadFirstUseAt().then((value) => {
      if (active) setFirstUse(value)
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    setRunning(null)
    setSummary(null)
    loadFlashcardPreferences(language).then((saved) => {
      if (active) setPreferences(saved)
    })
    return () => {
      active = false
    }
  }, [language])

  useEffect(() => {
    if (dictionary.installed || !dictionary.ready) return
    let active = true
    estimateDictionarySize(language)
      .then((bytes) => {
        if (active) setEstimatedSize(bytes)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [dictionary.installed, dictionary.ready, language])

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
      const pool = await vocabularyService.getStudyWords(
        language,
        preferences.level,
        translationLanguage,
      )
      const selected = await buildFreshWords(
        'quiz',
        preferences.level,
        pool,
        preferences.perSession,
        Date.now(),
        Math.random,
        language,
      )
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
          progressState.record(itemId, rating, today)
          void logReview(itemId, rating, new Date(), language)
        }}
        onActivity={() => void recordStudyActivity(today)}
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

  const currentMonth = monthKey(today)
  const monthName = parseLocalDate(`${month}-01`).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
  })
  const calendar = buildMonthCalendar(month, view.byDay, today, firstUse)
  const days = calendar.flat().filter((cell): cell is CalendarDay => cell !== null)
  const monthReviews = days.reduce((sum, day) => sum + day.count, 0)
  const monthStudied = days.filter((day) => day.count > 0).length
  const selected =
    days.find((day) => day.date === selectedDate) ??
    days.find((day) => day.date === today) ??
    null
  const selectedLabel = selected
    ? parseLocalDate(selected.date).toLocaleDateString('pt-BR', {
        day: 'numeric',
        month: 'long',
      })
    : ''
  const canPrev = canGoToPreviousMonth(month, firstUse)
  const canNext = canGoToNextMonth(month, today)
  const changeMonth = (delta: number) => {
    const next = addMonths(month, delta)
    setMonth(next)
    setSelectedDate(next === currentMonth ? today : null)
  }
  const goToday = () => {
    setMonth(currentMonth)
    setSelectedDate(today)
  }

  return (
    <section className="page">
      <header className="page-header">
        <h1>{messages.pages.overview.title}</h1>
        <p>{messages.pages.overview.description}</p>
      </header>

      <div className="overview-stats">
        <article className="panel stat-card stat-rose">
          <Flame size={20} aria-hidden="true" />
          <span className="stat-label">{text.currentStreak}</span>
          <strong className="stat-value">{view.streak}</strong>
          <span className="stat-unit">{text.day(view.streak)}</span>
        </article>
        <article className="panel stat-card stat-lavender">
          <Trophy size={20} aria-hidden="true" />
          <span className="stat-label">{text.bestStreak}</span>
          <strong className="stat-value">{view.best}</strong>
          <span className="stat-unit">{text.day(view.best)}</span>
        </article>
        <article className="panel stat-card stat-honey">
          <Repeat size={20} aria-hidden="true" />
          <span className="stat-label">{text.totalReviews}</span>
          <strong className="stat-value">{rhythmEvents.length}</strong>
          <span className="stat-unit">{text.review(rhythmEvents.length)}</span>
        </article>
        <article className="panel stat-card stat-sage">
          <Layers size={20} aria-hidden="true" />
          <span className="stat-label">{text.totalSessions}</span>
          <strong className="stat-value">{view.sessions.length}</strong>
          <span className="stat-unit">{text.session(view.sessions.length)}</span>
        </article>
      </div>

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

      <section className="panel practice-panel" aria-labelledby="practice-title">
        <header className="panel-heading">
          <div>
            <h2 id="practice-title">{text.practiceTitle}</h2>
            <p>{text.practiceHint}</p>
          </div>
          <Sparkles size={20} aria-hidden="true" />
        </header>

        {dictionary.ready && !dictionary.installed ? (
          <>
            <p>{messages.dictionary.needForStudy(config.namePt)}</p>
            {estimatedSize !== null ? (
              <p className="muted small">
                {messages.dictionary.estimatedSize(formatDictionarySize(estimatedSize))}
              </p>
            ) : null}
            <button
              type="button"
              className="primary"
              onClick={() => void dictionary.install()}
            >
              {messages.dictionary.installDictionary}
            </button>
          </>
        ) : (
          <>
            <div className="practice-actions">
              <button
                className="primary"
                disabled={practiceBusy || !dictionary.ready || !dictionary.installed}
                onClick={() => void startPractice('quiz')}
              >
                {messages.study.quiz}
              </button>
              <button
                className="secondary"
                disabled={practiceBusy || !dictionary.ready || !dictionary.installed}
                onClick={() => void startPractice('free')}
              >
                {messages.study.free}
              </button>
            </div>
            <p className="muted small">{messages.study.freeHint}</p>
          </>
        )}
      </section>

      <section className="panel activity-panel" aria-labelledby="activity-title">
        <header className="panel-heading">
          <div>
            <h2 id="activity-title">{text.activityTitle}</h2>
            <p>{text.activityHint(monthName)}</p>
          </div>
          <CalendarDays size={20} aria-hidden="true" />
        </header>

        <label className="filter-field" htmlFor="rhythm-language">
          {text.rhythmLanguage}
          <select
            id="rhythm-language"
            value={rhythmLanguage}
            onChange={(event) =>
              setRhythmLanguage(event.target.value as LanguageCode | 'ALL')
            }
          >
            <option value="ALL">{text.allLanguages}</option>
            {LANGUAGE_LIST.map((item) => (
              <option key={item.id} value={item.id}>
                {item.namePt}
              </option>
            ))}
          </select>
        </label>

        <div className="month-nav">
          <button
            type="button"
            className="month-nav-button"
            aria-label={text.previousMonth}
            disabled={!canPrev}
            aria-disabled={!canPrev}
            onClick={() => changeMonth(-1)}
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <button type="button" className="month-title" onClick={goToday}>
            {monthName}
          </button>
          <button
            type="button"
            className="month-nav-button"
            aria-label={text.nextMonth}
            disabled={!canNext}
            aria-disabled={!canNext}
            onClick={() => changeMonth(1)}
          >
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
        {month !== currentMonth ? (
          <button type="button" className="month-today" onClick={goToday}>
            {text.today}
          </button>
        ) : null}

        <div className="month-calendar">
          {text.weekdays.map((weekday) => (
            <span key={weekday} className="month-weekday" aria-hidden="true">
              {weekday}
            </span>
          ))}
          {calendar.flatMap((week, weekIndex) =>
            week.map((cell, dayIndex) => {
              if (!cell) {
                return (
                  <span
                    key={`${weekIndex}-${dayIndex}`}
                    className="heat-cell is-empty"
                    aria-hidden="true"
                  />
                )
              }
              const label = parseLocalDate(cell.date).toLocaleDateString('pt-BR')
              if (!cell.active) {
                return (
                  <span
                    key={cell.date}
                    className={`heat-cell is-out${cell.isToday ? ' is-today' : ''}`}
                    aria-hidden="true"
                  >
                    {cell.day}
                  </span>
                )
              }
              return (
                <button
                  key={cell.date}
                  type="button"
                  className={`heat-cell heat-level-${cell.level} day-cell${cell.isToday ? ' is-today' : ''}`}
                  aria-label={text.selectedDay(label, cell.count)}
                  title={text.selectedDay(label, cell.count)}
                  aria-pressed={selected?.date === cell.date}
                  onClick={() => setSelectedDate(cell.date)}
                >
                  {cell.day}
                </button>
              )
            }),
          )}
        </div>

        <footer className="heatmap-footer">
          {selected ? (
            <p className="heatmap-selected">
              {text.selectedDay(selectedLabel, selected.count)}
              {selected.count === 0 ? ` — ${text.noReviews}` : ''}
            </p>
          ) : null}
          <p className="heatmap-summary">{text.monthSummary(monthReviews, monthStudied)}</p>
          <div className="heatmap-legend" aria-hidden="true">
            <span>{text.legendLess}</span>
            {[0, 1, 2, 3, 4].map((level) => (
              <span key={level} className={`heat-cell heat-level-${level}`} />
            ))}
            <span>{text.legendMore}</span>
          </div>
        </footer>
      </section>
    </section>
  )
}
