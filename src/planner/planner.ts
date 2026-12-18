import { addDays, parseLocalDate, type LocalDate } from '../domain/dates'
import type { ReviewProgress } from '../domain/review'
import { ALL_LEVELS, type Level, type VocabularyItem } from '../domain/vocabulary'

export const DEFAULT_DAILY_GOAL = 20
export const DEFAULT_STUDY_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6]

export interface StudyDay {
  date: LocalDate
  cards: number
  goal: number
}

export interface PlannerSettings {
  dailyGoal: number
  studyWeekdays: number[]
}

export interface ForecastDay {
  date: LocalDate
  count: number
}

export interface LevelProgress {
  level: Level
  started: number
  total: number
  percent: number
}

export interface Redistribution {
  changes: ReviewProgress[]
  preview: ForecastDay[]
}

function isStudyDay(date: LocalDate, settings: PlannerSettings): boolean {
  return settings.studyWeekdays.includes(parseLocalDate(date).getDay())
}

export function currentStreak(
  days: readonly StudyDay[],
  today: LocalDate,
  settings: PlannerSettings,
): number {
  const studied = new Set(days.filter((day) => day.cards > 0).map((day) => day.date))
  let cursor = studied.has(today) ? today : addDays(today, -1)
  let streak = 0

  for (let checked = 0; checked < 3660; checked += 1) {
    if (isStudyDay(cursor, settings)) {
      if (!studied.has(cursor)) break
      streak += 1
    }
    cursor = addDays(cursor, -1)
  }

  return streak
}

export function buildForecast(
  progress: Iterable<ReviewProgress>,
  today: LocalDate,
  count = 14,
): ForecastDay[] {
  if (count <= 0) return []

  const days = Array.from({ length: count }, (_, index) => ({
    date: addDays(today, index),
    count: 0,
  }))
  const byDate = new Map(days.map((day) => [day.date, day]))

  for (const item of progress) {
    if (!item.nextReview) continue

    const date = item.nextReview <= today ? today : item.nextReview
    const day = byDate.get(date)
    if (day) day.count += 1
  }

  return days
}

export function levelProgress(
  vocabulary: readonly VocabularyItem[],
  progress: ReadonlyMap<string, ReviewProgress>,
): LevelProgress[] {
  const allowed: readonly string[] = ALL_LEVELS
  const totals = new Map<string, { started: number; total: number }>(
    ALL_LEVELS.map((level) => [level, { started: 0, total: 0 }]),
  )

  for (const item of vocabulary) {
    if (!allowed.includes(item.level)) continue
    const entry = totals.get(item.level)
    if (!entry) continue

    entry.total += 1
    if (progress.has(item.id)) entry.started += 1
  }

  return ALL_LEVELS.map((level) => {
    const entry = totals.get(level) ?? { started: 0, total: 0 }
    return {
      level,
      started: entry.started,
      total: entry.total,
      percent: entry.total === 0 ? 0 : Math.round((entry.started / entry.total) * 100),
    }
  })
}

export function redistributeOverdue(
  progress: Iterable<ReviewProgress>,
  today: LocalDate,
  dailyLimit = 20,
): Redistribution {
  const limit = Math.max(1, Math.floor(dailyLimit))
  const items = [...progress]
  const due = items
    .filter((item) => item.nextReview !== undefined && item.nextReview <= today)
    .sort((left, right) => {
      const leftDate = left.nextReview ?? ''
      const rightDate = right.nextReview ?? ''
      if (leftDate !== rightDate) return leftDate < rightDate ? -1 : 1
      return left.id.localeCompare(right.id)
    })

  const keep = due.slice(0, limit)
  const excess = due.slice(limit)
  const counts = new Map<LocalDate, number>()

  for (const item of items) {
    if (item.nextReview && item.nextReview > today) {
      counts.set(item.nextReview, (counts.get(item.nextReview) ?? 0) + 1)
    }
  }

  if (keep.length > 0) counts.set(today, keep.length)

  const changes: ReviewProgress[] = []
  let offset = 1

  for (const item of excess) {
    while ((counts.get(addDays(today, offset)) ?? 0) >= limit) {
      offset += 1
    }

    const date = addDays(today, offset)
    counts.set(date, (counts.get(date) ?? 0) + 1)
    changes.push({ ...item, nextReview: date })
  }

  const previewDays = excess.length === 0 ? 1 : offset + 1
  const preview = Array.from({ length: previewDays }, (_, index) => {
    const date = addDays(today, index)
    return { date, count: counts.get(date) ?? 0 }
  })

  return { changes, preview }
}
