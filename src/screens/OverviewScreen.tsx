import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, Flame, History, Repeat, Trophy } from 'lucide-react'
import { parseLocalDate, todayLocal } from '../domain/dates'
import type { ReviewEvent } from '../domain/review'
import { loadReviewEvents } from '../data/review-events'
import { messages } from '../i18n'
import {
  buildHeatmap,
  buildSessions,
  currentStreak,
  formatDuration,
  formatSessionDate,
  formatSessionTime,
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
  const today = todayLocal()

  useEffect(() => {
    let active = true
    loadReviewEvents().then((loaded) => {
      if (active) setEvents(loaded)
    })
    return () => {
      active = false
    }
  }, [])

  const view = useMemo(() => {
    const byDay = reviewsByDay(events ?? [])
    const weeks = buildHeatmap(byDay, today)
    const sessions = buildSessions(events ?? [])

    return {
      byDay,
      weeks,
      sessions,
      streak: currentStreak(byDay, today),
      best: longestStreak(byDay),
    }
  }, [events, today])

  if (!events) {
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

  const days = view.weeks.flat()
  const selected: HeatmapDay =
    days.find((day) => day.date === selectedDate) ??
    days.find((day) => day.date === today) ??
    days[days.length - 1]
  const months = view.weeks.map((week, index) => {
    const previous = view.weeks[index - 1]?.[0]?.date
    const current = week[0]?.date
    return current && (!previous || monthLabel(previous) !== monthLabel(current))
      ? monthLabel(current)
      : ''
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

      <section className="panel activity-panel" aria-labelledby="activity-title">
        <header className="panel-heading">
          <div>
            <h2 id="activity-title">{text.activityTitle}</h2>
            <p>{text.activityHint}</p>
          </div>
          <CalendarDays size={20} aria-hidden="true" />
        </header>

        <div className="heatmap-scroll">
          <div className="heatmap-months" aria-hidden="true">
            {months.map((month, index) => (
              <span key={view.weeks[index]?.[0]?.date}>{month}</span>
            ))}
          </div>
          <div className="heatmap-body">
            <div className="heatmap-weekdays" aria-hidden="true">
              {text.weekdays.map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>
            <div className="heatmap-grid">
              {days.map((day) => (
                <button
                  key={day.date}
                  type="button"
                  className={`heat-cell heat-level-${day.level}`}
                  aria-label={text.selectedDay(
                    parseLocalDate(day.date).toLocaleDateString('pt-BR'),
                    day.count,
                  )}
                  aria-pressed={selected.date === day.date}
                  onClick={() => setSelectedDate(day.date)}
                />
              ))}
            </div>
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
