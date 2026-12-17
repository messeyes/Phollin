import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, Flame, History, Repeat, Sparkles, Target, Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { recordStudyActivity } from '../data/planner-store'
import { loadReviewEvents, logReview } from '../data/review-events'
import { useLibrary } from '../data/useLibrary'
import { useProgress } from '../data/useProgress'
import { parseLocalDate, todayLocal } from '../domain/dates'
import type { ReviewEvent } from '../domain/review'
import { messages } from '../i18n'
import { buildForecast } from '../planner/planner'
import { usePlanner } from '../planner/usePlanner'
import { buildDailySession, buildFreeSession, type SessionCard } from '../study/session'
import { StudySession, type StudyMode } from '../study/StudySession'
import { useFrenchVoice } from '../study/useFrenchVoice'
import {
  buildHeatmap,
  buildSessions,
  currentStreak,
  formatDuration,
  formatSessionDate,
  formatSessionTime,
  HEATMAP_WEEKS,
  longestStreak,
  reviewsByDay,
  type HeatmapDay,
} from '../overview/overview'

const text = messages.overview

function monthLabel(date: string): string {
  return parseLocalDate(date).toLocaleDateString('pt-BR', { month: 'short' })
}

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
  const [weeksCount, setWeeksCount] = useState(HEATMAP_WEEKS)
  const observerRef = useRef<ResizeObserver | null>(null)
  const heatmapRef = useCallback((node: HTMLDivElement | null) => {
    observerRef.current?.disconnect()
    if (!node) return
    observerRef.current = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width
      setWeeksCount(width < 480 ? 12 : width < 900 ? 14 : HEATMAP_WEEKS)
    })
    observerRef.current.observe(node)
  }, [])

  useEffect(() => {
    let active = true
    loadReviewEvents().then((loaded) => {
      if (active) setEvents(loaded)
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
    const weeks = buildHeatmap(byDay, today, weeksCount)
    const sessions = buildSessions(events ?? [])

    return {
      byDay,
      weeks,
      sessions,
      streak: currentStreak(byDay, today),
      best: longestStreak(byDay),
    }
  }, [events, today, weeksCount])

  if (!events || !library.ready || !progressState.ready || !planner.ready) {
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

  const days = view.weeks.flat()
  const selected: HeatmapDay =
    days.find((day) => day.date === selectedDate) ??
    days.find((day) => day.date === today) ??
    days[days.length - 1]
  const monthLabels: { index: number; label: string }[] = []
  view.weeks.forEach((week, index) => {
    const previous = view.weeks[index - 1]?.[0]?.date
    const current = week[0]?.date
    if (!current || (previous && monthLabel(previous) === monthLabel(current))) return
    const last = monthLabels[monthLabels.length - 1]
    if (last && index - last.index < 2) return
    monthLabels.push({ index, label: monthLabel(current) })
  })
  const selectedLabel = parseLocalDate(selected.date).toLocaleDateString('pt-BR', {
    day: 'numeric',
    month: 'long',
  })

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
            <p>{text.activityHint}</p>
          </div>
          <CalendarDays size={20} aria-hidden="true" />
        </header>

        <div className="heatmap-scroll" ref={heatmapRef}>
          <div
            className="heatmap-calendar"
            style={{ gridTemplateColumns: `28px repeat(${weeksCount}, minmax(0, 1fr))` }}
          >
            {monthLabels.map(({ index, label }) => (
              <span
                key={view.weeks[index]?.[0]?.date}
                className="heatmap-month"
                style={{ gridColumn: index + 2, gridRow: 1 }}
                aria-hidden="true"
              >
                {label}
              </span>
            ))}
            {text.weekdays.map((day, index) => (
              <span
                key={day}
                className="heatmap-weekday"
                style={{ gridColumn: 1, gridRow: index + 2 }}
                aria-hidden="true"
              >
                {day}
              </span>
            ))}
            {view.weeks.map((week, weekIndex) =>
              week.map((day, dayIndex) => (
                <button
                  key={day.date}
                  type="button"
                  className={`heat-cell heat-level-${day.level}${day.date === today ? ' is-today' : ''}`}
                  style={{ gridColumn: weekIndex + 2, gridRow: dayIndex + 2 }}
                  aria-label={text.selectedDay(
                    parseLocalDate(day.date).toLocaleDateString('pt-BR'),
                    day.count,
                  )}
                  title={text.selectedDay(
                    parseLocalDate(day.date).toLocaleDateString('pt-BR'),
                    day.count,
                  )}
                  aria-pressed={selected.date === day.date}
                  onClick={() => setSelectedDate(day.date)}
                />
              )),
            )}
          </div>
        </div>

        <footer className="heatmap-footer">
          <p className="heatmap-selected">
            {text.selectedDay(selectedLabel, selected.count)}
            {selected.count === 0 ? ` — ${text.noReviews}` : ''}
          </p>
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
