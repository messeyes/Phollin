import { addDays, toLocalDate, type LocalDate } from '../domain/dates'
import type { ReviewEvent } from '../domain/review'

export const SESSION_GAP_MS = 30 * 60 * 1000

export type HeatLevel = 0 | 1 | 2 | 3 | 4

export interface ReviewSession {
  startedAt: string
  endedAt: string
  cards: number
}

export interface CalendarDay {
  date: LocalDate
  day: number
  count: number
  level: HeatLevel
  active: boolean
  isToday: boolean
}

export type CalendarCell = CalendarDay | null

export function reviewsByDay(events: readonly ReviewEvent[]): Map<LocalDate, number> {
  const counts = new Map<LocalDate, number>()

  for (const event of events) {
    const date = toLocalDate(new Date(event.at))
    counts.set(date, (counts.get(date) ?? 0) + 1)
  }

  return counts
}

export function buildSessions(events: readonly ReviewEvent[]): ReviewSession[] {
  const ordered = [...events].sort((left, right) => left.at.localeCompare(right.at))
  const sessions: ReviewSession[] = []
  let current: ReviewSession | null = null
  let previous: number | null = null

  for (const event of ordered) {
    const time = new Date(event.at).getTime()
    const startsNew = previous === null || time - previous > SESSION_GAP_MS

    if (startsNew || current === null) {
      if (current) sessions.push(current)
      current = { startedAt: event.at, endedAt: event.at, cards: 1 }
    } else if (current) {
      current.endedAt = event.at
      current.cards += 1
    }

    previous = time
  }

  if (current) sessions.push(current)
  return sessions.reverse()
}

export function currentStreak(counts: ReadonlyMap<LocalDate, number>, today: LocalDate): number {
  let cursor = (counts.get(today) ?? 0) > 0 ? today : addDays(today, -1)
  let streak = 0

  while ((counts.get(cursor) ?? 0) > 0) {
    streak += 1
    cursor = addDays(cursor, -1)
  }

  return streak
}

export function longestStreak(counts: ReadonlyMap<LocalDate, number>): number {
  const studied = [...counts.keys()].filter((date) => (counts.get(date) ?? 0) > 0).sort()
  let longest = 0
  let run = 0
  let previous: LocalDate | null = null

  for (const date of studied) {
    run = previous && addDays(previous, 1) === date ? run + 1 : 1
    longest = Math.max(longest, run)
    previous = date
  }

  return longest
}

export function heatLevel(count: number): HeatLevel {
  if (count <= 0) return 0
  if (count <= 5) return 1
  if (count <= 10) return 2
  if (count <= 20) return 3
  return 4
}

export function monthKey(date: LocalDate): string {
  return date.slice(0, 7)
}

export function addMonths(month: string, delta: number): string {
  const [year, monthNumber] = month.split('-').map(Number)
  const shifted = new Date(year, monthNumber - 1 + delta, 1)
  return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, '0')}`
}

export function canGoToPreviousMonth(month: string, firstUse: LocalDate): boolean {
  return month > monthKey(firstUse)
}

export function canGoToNextMonth(month: string, today: LocalDate): boolean {
  return month < monthKey(today)
}

export function buildMonthCalendar(
  month: string,
  counts: ReadonlyMap<LocalDate, number>,
  today: LocalDate,
  firstUse: LocalDate,
): CalendarCell[][] {
  const [year, monthNumber] = month.split('-').map(Number)
  const daysInMonth = new Date(year, monthNumber, 0).getDate()
  const offset = (new Date(year, monthNumber - 1, 1).getDay() + 6) % 7
  const cells: CalendarCell[] = Array.from({ length: offset }, () => null)

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = `${month}-${String(day).padStart(2, '0')}`
    const count = counts.get(date) ?? 0
    cells.push({
      date,
      day,
      count,
      level: heatLevel(count),
      active: date >= firstUse && date <= today,
      isToday: date === today,
    })
  }

  while (cells.length % 7 !== 0) cells.push(null)

  const weeks: CalendarCell[][] = []
  for (let index = 0; index < cells.length; index += 7) {
    weeks.push(cells.slice(index, index + 7))
  }
  return weeks
}

export function formatSessionTime(value: string): string {
  return new Date(value).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatSessionDate(value: string): string {
  return new Date(value).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
  })
}

export function formatDuration(session: ReviewSession): string {
  const minutes = Math.round(
    (new Date(session.endedAt).getTime() - new Date(session.startedAt).getTime()) / 60000,
  )

  if (minutes < 1) return '<1 min'
  return `${minutes} min`
}
