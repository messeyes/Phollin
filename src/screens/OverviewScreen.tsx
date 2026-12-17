import { useEffect, useMemo, useState } from 'react'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Flame,
  History,
  Repeat,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { loadFirstUseAt } from '../data/first-use'
import { recordStudyActivity } from '../data/planner-store'
import { loadReviewEvents, logReview } from '../data/review-events'
import { useLibrary } from '../data/useLibrary'
import { useProgress } from '../data/useProgress'
import { parseLocalDate, todayLocal, type LocalDate } from '../domain/dates'
import type { ReviewEvent } from '../domain/review'
import { messages } from '../i18n'
import {
  addMonths,
  buildMonthCalendar,
  buildSessions,
  canGoToNextMonth,
  canGoToPreviousMonth,
  currentStreak,
  formatDuration,
  formatSessionDate,
  formatSessionTime,
  longestStreak,
  monthKey,
  reviewsByDay,
  type CalendarDay,
} from '../overview/overview'
import { buildForecast } from '../planner/planner'
import { usePlanner } from '../planner/usePlanner'
import { buildDailySession, buildFreeSession, type SessionCard } from '../study/session'
import { StudySession, type StudyMode } from '../study/StudySession'
import { useFrenchVoice } from '../study/useFrenchVoice'

const text = messages.overview

export function OverviewScreen() {
  const [events, setEvents] = useState<ReviewEvent[] | null>(null)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [running, setRunning] = useState<{ mode: StudyMode; cards: SessionCard[] } | null>(
    null,
  )
  const [summary, setSummary] = useState<{ mode: StudyMode; count: number } | null>(null)
  const library = useLibrary()
  const progressState = useProgress()
  const planner = usePlanner()
  const voice = useFrenchVoice()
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

  const daily = useMemo(
    () => buildDailySession(library.vocabulary, progressState.progress, today),
    [library.vocabulary, progressState.progress, today],
  )

  const view = useMemo(() => {
    const byDay = reviewsByDay(events ?? [])
    const sessions = buildSessions(events ?? [])

    return {
      byDay,
      sessions,
      streak: currentStreak(byDay, today),
      best: longestStreak(byDay),
    }
  }, [events, today])

  if (!events || !firstUse || !library.ready || !progressState.ready || !planner.ready) {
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

  if (running) {
    return (
      <StudySession
        mode={running.mode}
        cards={running.cards}
        voice={voice}
        onAnswer={(itemId, rating) => {
          progressState.record(itemId, rating, today)
          void logReview(itemId, rating)
        }}
        onActivity={() => void recordStudyActivity(today)}
        onFinish={(count) => {
          setSummary({ mode: running.mode, count })
          setRunning(null)
        }}
        onExit={() => setRunning(null)}
      />
    )
  }

  const start = (mode: StudyMode, cards: SessionCard[]) => {
    setSummary(null)
    setRunning({ mode, cards })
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
          <strong className="stat-value">{events.length}</strong>
          <span className="stat-unit">{text.review(events.length)}</span>
        </article>
        <article className="panel stat-card stat-sage">
          <History size={20} aria-hidden="true" />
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

        <div className="practice-actions">
          <button
            className="primary"
            disabled={daily.length === 0}
            onClick={() => start('quiz', daily)}
          >
            {messages.study.quiz}
          </button>
          <button
            className="secondary"
            onClick={() => start('free', buildFreeSession(library.vocabulary))}
          >
            {messages.study.free}
          </button>
        </div>
        <p className="muted small">
          {daily.length === 0 ? messages.study.allDone : messages.study.freeHint}
        </p>
      </section>

      <section className="panel activity-panel" aria-labelledby="activity-title">
        <header className="panel-heading">
          <div>
            <h2 id="activity-title">{text.activityTitle}</h2>
            <p>{text.activityHint(monthName)}</p>
          </div>
          <CalendarDays size={20} aria-hidden="true" />
        </header>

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

      <section className="panel history-panel" aria-labelledby="history-title">
        <header className="panel-heading">
          <div>
            <h2 id="history-title">{text.historyTitle}</h2>
            <p>{text.historyHint}</p>
          </div>
          <History size={20} aria-hidden="true" />
        </header>

        {view.sessions.length === 0 ? (
          <p className="history-empty">{text.noHistory}</p>
        ) : (
          <ul className="history-list">
            {view.sessions.slice(0, 8).map((session) => (
              <li key={session.startedAt} className="history-row">
                <span className="history-date">
                  <strong>{formatSessionDate(session.startedAt)}</strong>
                  <span>
                    {formatSessionTime(session.startedAt)}–
                    {formatSessionTime(session.endedAt)}
                  </span>
                </span>
                <span className="history-cards">{text.sessionCards(session.cards)}</span>
                <span className="history-duration">{formatDuration(session)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  )
}
