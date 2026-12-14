import { useMemo, useState, type FormEvent } from 'react'
import { useLibrary } from '../data/useLibrary'
import { useProgress } from '../data/useProgress'
import { parseLocalDate, todayLocal, toLocalDate } from '../domain/dates'
import type { ReviewProgress } from '../domain/review'
import { PERSONAL_LEVEL, type Level, type VocabularyItem } from '../domain/vocabulary'
import { messages } from '../i18n'
import {
  buildForecast,
  currentStreak,
  levelProgress,
  redistributeOverdue,
  type ForecastDay,
  type PlannerSettings,
  type StudyDay,
} from '../planner/planner'
import { usePlanner } from '../planner/usePlanner'

function monthTitle(month: Date): string {
  const label = month.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

function shortDate(date: string): string {
  return parseLocalDate(date).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
  })
}

function levelLabel(level: Level): string {
  return level === PERSONAL_LEVEL ? messages.dictionary.personalLevel : level
}

function Calendar({
  days,
  settings,
  today,
}: {
  days: readonly StudyDay[]
  settings: PlannerSettings
  today: string
}) {
  const [month, setMonth] = useState(() => {
    const current = parseLocalDate(today)
    return new Date(current.getFullYear(), current.getMonth(), 1)
  })
  const byDate = useMemo(() => new Map(days.map((day) => [day.date, day])), [days])
  const firstWeekday = new Date(month.getFullYear(), month.getMonth(), 1).getDay()
  const totalDays = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cells = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: totalDays }, (_, index) => index + 1),
  ]

  const moveMonth = (offset: number) => {
    setMonth(new Date(month.getFullYear(), month.getMonth() + offset, 1))
  }

  return (
    <div className="panel">
      <div className="panel-header">
        <h2>{messages.planner.calendarTitle}</h2>
        <div className="month-nav">
          <button
            type="button"
            className="month-button"
            onClick={() => moveMonth(-1)}
            aria-label={messages.planner.previousMonth}
          >
            ‹
          </button>
          <span>{monthTitle(month)}</span>
          <button
            type="button"
            className="month-button"
            onClick={() => moveMonth(1)}
            aria-label={messages.planner.nextMonth}
          >
            ›
          </button>
        </div>
      </div>

      <div className="calendar-weekdays">
        {messages.planner.weekdays.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>

      <div className="calendar-grid">
        {cells.map((dayNumber, index) => {
          if (dayNumber === null) {
            return <span key={`empty-${index}`} className="calendar-day empty" />
          }

          const date = toLocalDate(
            new Date(month.getFullYear(), month.getMonth(), dayNumber),
          )
          const studied = byDate.get(date)
          const isStudyDay = settings.studyWeekdays.includes(
            new Date(month.getFullYear(), month.getMonth(), dayNumber).getDay(),
          )
          const goalMet = studied !== undefined && studied.cards >= studied.goal
          const classes = [
            'calendar-day',
            isStudyDay ? 'study-day' : '',
            date === today ? 'today' : '',
            goalMet ? 'goal-met' : '',
          ]
            .filter(Boolean)
            .join(' ')

          return (
            <span
              key={date}
              className={classes}
              title={
                studied
                  ? `${studied.cards} ${studied.cards === 1 ? 'cartão' : 'cartões'}`
                  : undefined
              }
            >
              <span className="calendar-date">{dayNumber}</span>
              {studied && studied.cards > 0 ? (
                <span className="calendar-count">{studied.cards}</span>
              ) : null}
            </span>
          )
        })}
      </div>

      {days.length === 0 ? (
        <p className="muted small">{messages.planner.noHistory}</p>
      ) : null}
    </div>
  )
}

interface PlannerContentProps {
  settings: PlannerSettings
  days: StudyDay[]
  vocabulary: readonly VocabularyItem[]
  progress: ReadonlyMap<string, ReviewProgress>
  updateSettings: (settings: PlannerSettings) => Promise<void>
  replaceAll: (progress: readonly ReviewProgress[]) => Promise<void>
}

function PlannerContent({
  settings,
  days,
  vocabulary,
  progress,
  updateSettings,
  replaceAll,
}: PlannerContentProps) {
  const today = todayLocal()
  const [goalDraft, setGoalDraft] = useState(String(settings.dailyGoal))
  const [status, setStatus] = useState('')
  const [preview, setPreview] = useState<ForecastDay[] | null>(null)
  const [busy, setBusy] = useState(false)

  const forecast = useMemo(
    () => buildForecast(progress.values(), today, 14),
    [progress, today],
  )
  const levels = useMemo(
    () => levelProgress(vocabulary, progress).filter((entry) => entry.total > 0),
    [vocabulary, progress],
  )
  const plan = useMemo(
    () => redistributeOverdue(progress.values(), today),
    [progress, today],
  )
  const streak = currentStreak(days, today, settings)
  const todayCards = days.find((day) => day.date === today)?.cards ?? 0
  const overdue = forecast[0]?.count ?? 0

  const save = async (next: PlannerSettings) => {
    try {
      await updateSettings(next)
      setStatus('')
    } catch {
      setStatus(messages.planner.settingsFailed)
    }
  }

  const submitGoal = (event: FormEvent) => {
    event.preventDefault()
    const value = Number(goalDraft)

    if (!Number.isInteger(value) || value < 1 || value > 200) {
      setGoalDraft(String(settings.dailyGoal))
      return
    }

    void save({ ...settings, dailyGoal: value })
  }

  const toggleWeekday = (weekday: number) => {
    const selected = settings.studyWeekdays.includes(weekday)
    const next = selected
      ? settings.studyWeekdays.filter((day) => day !== weekday)
      : [...settings.studyWeekdays, weekday].sort((left, right) => left - right)

    if (next.length === 0) return

    void save({ ...settings, studyWeekdays: next })
  }

  const confirmRedistribution = async () => {
    if (plan.changes.length === 0) return

    setBusy(true)
    const changes = new Map(plan.changes.map((item) => [item.id, item]))
    const next = [...progress.values()].map((item) => changes.get(item.id) ?? item)

    try {
      await replaceAll(next)
      setStatus(messages.planner.redistributeDone(plan.changes.length))
      setPreview(null)
    } catch {
      setStatus(messages.planner.settingsFailed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="planner">
      <h1>{messages.planner.title}</h1>

      <div className="planner-stats">
        <div className="stat">
          <strong>
            {todayCards}/{settings.dailyGoal}
          </strong>
          <span>{messages.planner.todayTitle}</span>
        </div>
        <div className="stat">
          <strong>{streak}</strong>
          <span>{messages.planner.streak}</span>
        </div>
        <div className="stat">
          <strong>{overdue}</strong>
          <span>{messages.planner.overdue}</span>
        </div>
      </div>

      <div className="panel">
        <h2>{messages.planner.settingsTitle}</h2>
        <form className="goal-form" onSubmit={submitGoal}>
          <label className="goal-label" htmlFor="daily-goal">
            {messages.planner.goal}
          </label>
          <div className="goal-row">
            <input
              id="daily-goal"
              className="goal-input"
              type="number"
              min={1}
              max={200}
              inputMode="numeric"
              value={goalDraft}
              onChange={(event) => setGoalDraft(event.target.value)}
            />
            <button className="secondary compact" type="submit">
              {messages.planner.save}
            </button>
          </div>
        </form>
        <p className="muted small">{messages.planner.goalHint}</p>

        <div className="weekday-block">
          <span>{messages.planner.studyDays}</span>
          <div className="weekdays">
            {messages.planner.weekdays.map((label, weekday) => (
              <label key={label} className="weekday">
                <input
                  type="checkbox"
                  checked={settings.studyWeekdays.includes(weekday)}
                  onChange={() => toggleWeekday(weekday)}
                />
                {label}
              </label>
            ))}
          </div>
        </div>

        {status ? (
          <p className="status-ok" role="status">
            {status}
          </p>
        ) : null}
      </div>

      <Calendar days={days} settings={settings} today={today} />

      <div className="panel">
        <div className="panel-header">
          <h2>{messages.planner.forecastTitle}</h2>
          <span className="muted small">{messages.planner.forecastHint}</span>
        </div>
        <div className="forecast-grid">
          {forecast.map((day) => {
            const date = parseLocalDate(day.date)
            return (
              <div
                key={day.date}
                className={`forecast-day${day.date === today ? ' today' : ''}${
                  day.count > 0 ? ' has-reviews' : ''
                }`}
              >
                <span className="forecast-weekday">
                  {messages.planner.weekdays[date.getDay()]}
                </span>
                <span className="forecast-date">{date.getDate()}</span>
                <strong>{day.count}</strong>
              </div>
            )
          })}
        </div>
      </div>

      <div className="panel">
        <h2>{messages.planner.levelsTitle}</h2>
        <p className="muted small">{messages.planner.levelsHint}</p>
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
      </div>

      <div className="panel">
        <h2>{messages.planner.redistributeTitle}</h2>
        <p className="muted small">{messages.planner.redistributeHint}</p>

        {preview ? (
          <div className="confirm-box">
            <strong>{messages.planner.redistributePreview}</strong>
            <ul className="preview-list">
              {preview.map((day) => (
                <li key={day.date}>
                  <span>{shortDate(day.date)}</span>
                  <span>{messages.planner.overdueCards(day.count)}</span>
                </li>
              ))}
            </ul>
            <p className="muted small">{messages.planner.redistributeWarning}</p>
            <div className="confirm-actions">
              <button
                className="primary"
                onClick={() => void confirmRedistribution()}
                disabled={busy}
              >
                {messages.planner.redistributeConfirm}
              </button>
              <button
                className="secondary"
                onClick={() => setPreview(null)}
                disabled={busy}
              >
                {messages.planner.redistributeCancel}
              </button>
            </div>
          </div>
        ) : plan.changes.length > 0 ? (
          <button className="primary" onClick={() => setPreview(plan.preview)}>
            {messages.planner.redistributeButton}
          </button>
        ) : (
          <p className="done">{messages.planner.redistributeNone}</p>
        )}
      </div>
    </section>
  )
}

export function PlannerScreen() {
  const planner = usePlanner()
  const { progress, ready, replaceAll } = useProgress()
  const library = useLibrary()

  if (!planner.ready || !ready || !library.ready) {
    return <p className="muted">{messages.planner.loading}</p>
  }

  return (
    <PlannerContent
      settings={planner.settings}
      days={planner.days}
      vocabulary={library.vocabulary}
      progress={progress}
      updateSettings={planner.updateSettings}
      replaceAll={replaceAll}
    />
  )
}
