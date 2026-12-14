import { addDays, parseLocalDate, toLocalDate, type LocalDate } from '../domain/dates'
import type { ReviewEvent } from '../domain/review'

export const SESSION_GAP_MS = 30 * 60 * 1000
export const HEATMAP_WEEKS = 17

export type HeatLevel = 0 | 1 | 2 | 3 | 4

export interface ReviewSession {
  startedAt: string
  endedAt: string
  cards: number
}

export interface HeatmapDay {
  date: LocalDate
  count: number
  level: HeatLevel
}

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

export function buildHeatmap(
  counts: ReadonlyMap<LocalDate, number>,
  today: LocalDate,
  weeks = HEATMAP_WEEKS,
): HeatmapDay[][] {
  const weekday = (parseLocalDate(today).getDay() + 6) % 7
  const currentMonday = addDays(today, -weekday)
  const firstMonday = addDays(currentMonday, -(weeks - 1) * 7)

  return Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const date = addDays(firstMonday, week * 7 + day)
      const count = counts.get(date) ?? 0
      return { date, count, level: heatLevel(count) }
    }),
  )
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
