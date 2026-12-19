import { useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import {
  addMonths,
  buildMonthCalendar,
  canGoToNextMonth,
  canGoToPreviousMonth,
  monthKey,
  type CalendarDay,
} from '../../domain/study-rhythm/calendar'
import { parseLocalDate, type LocalDate } from '../../domain/dates'
import { LANGUAGE_LIST, type LanguageCode } from '../../domain/language/config'
import { messages } from '../i18n'

interface OverviewCalendarProps {
  byDay: ReadonlyMap<LocalDate, number>
  today: LocalDate
  firstUse: LocalDate
  rhythmLanguage: LanguageCode | 'ALL'
  onRhythmLanguageChange: (language: LanguageCode | 'ALL') => void
}

export function OverviewCalendar({
  byDay,
  today,
  firstUse,
  rhythmLanguage,
  onRhythmLanguageChange,
}: OverviewCalendarProps) {
  const text = messages.overview
  const currentMonth = monthKey(today)
  const [month, setMonth] = useState(currentMonth)
  const [selectedDate, setSelectedDate] = useState<LocalDate | null>(null)

  const monthName = parseLocalDate(`${month}-01`).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
  })
  const calendar = buildMonthCalendar(month, byDay, today, firstUse)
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
            onRhythmLanguageChange(event.target.value as LanguageCode | 'ALL')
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
  )
}
