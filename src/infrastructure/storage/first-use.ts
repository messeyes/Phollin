import { toLocalDate, todayLocal, type LocalDate } from '../../domain/dates'
import { db } from './db'
import { loadReviewEvents } from './review-events'

const FIRST_USE_KEY = 'firstUseAt'

export function resolveFirstUseAt(
  stored: string | undefined,
  earliestReviewAt: string | undefined,
  today: LocalDate,
): LocalDate {
  if (stored) return stored
  if (earliestReviewAt) return toLocalDate(new Date(earliestReviewAt))
  return today
}

export async function loadFirstUseAt(): Promise<LocalDate> {
  const row = await db.settings.get(FIRST_USE_KEY)
  if (typeof row?.value === 'string' && row.value) return row.value

  const events = await loadReviewEvents()
  const earliest = events.reduce<string | undefined>(
    (min, event) => (min === undefined || event.at < min ? event.at : min),
    undefined,
  )
  const firstUse = resolveFirstUseAt(undefined, earliest, todayLocal())
  await db.settings.put({ key: FIRST_USE_KEY, value: firstUse })
  return firstUse
}
