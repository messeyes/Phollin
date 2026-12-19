import type { AppPorts } from '../ports'
import type { LanguageCode } from '../../domain/language/config'
import type { LocalDate } from '../../domain/dates'
import type { ReviewEvent } from '../../domain/review'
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
  type CalendarCell,
} from '../../domain/study-rhythm/calendar'

export interface StudyRhythmQuery {
  events: readonly ReviewEvent[]
  language: LanguageCode | 'ALL'
  today: LocalDate
  month: string
  firstUse: LocalDate
}

export interface StudyRhythm {
  events: ReviewEvent[]
  byDay: Map<string, number>
  sessions: ReturnType<typeof buildSessions>
  streak: number
  best: number
  calendar: CalendarCell[][]
  monthReviews: number
  monthStudied: number
  canPrevious: boolean
  canNext: boolean
}

export function filterEventsByLanguage(
  events: readonly ReviewEvent[],
  language: LanguageCode | 'ALL',
): ReviewEvent[] {
  return events.filter(
    (event) => language === 'ALL' || (event.language ?? 'fr') === language,
  )
}

export function getStudyRhythm(query: StudyRhythmQuery): StudyRhythm {
  const events = filterEventsByLanguage(query.events, query.language)
  const byDay = reviewsByDay(events)
  const calendar = buildMonthCalendar(query.month, byDay, query.today, query.firstUse)
  const days = calendar
    .flat()
    .filter((cell): cell is NonNullable<CalendarCell> => cell !== null && cell.active)

  return {
    events,
    byDay,
    sessions: buildSessions(events),
    streak: currentStreak(byDay, query.today),
    best: longestStreak(byDay),
    calendar,
    monthReviews: days.reduce((sum, day) => sum + day.count, 0),
    monthStudied: days.filter((day) => day.count > 0).length,
    canPrevious: canGoToPreviousMonth(query.month, query.firstUse),
    canNext: canGoToNextMonth(query.month, query.today),
  }
}

export function changeRhythmMonth(month: string, delta: -1 | 1): string {
  return addMonths(month, delta)
}

export function currentRhythmMonth(today: LocalDate): string {
  return monthKey(today)
}

export function createStudyRhythmUseCases(ports: AppPorts) {
  return {
    rhythm: (query: StudyRhythmQuery) => getStudyRhythm(query),
    changeMonth: changeRhythmMonth,
    currentMonth: currentRhythmMonth,
    loadFirstUse: () => ports.firstUse.load(),
    loadEvents: () => ports.reviewLog.loadAll(),
    recordActivity: (date: LocalDate) => ports.planner.recordActivity(date),
  }
}
