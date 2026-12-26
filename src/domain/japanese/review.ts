import type { LocalDate } from '../dates'
import { isDue, type ReviewProgress, type ReviewRating } from '../review'

export type JapaneseReviewButton = 'easy' | 'good' | 'hard' | 'again'
export const JAPANESE_REVIEW_BUTTONS: JapaneseReviewButton[] = ['easy', 'good', 'hard', 'again']

const RATING_BY_BUTTON: Record<JapaneseReviewButton, ReviewRating> = {
  easy: 'easy',
  good: 'good',
  hard: 'hard',
  again: 'again',
}

export function ratingForJapaneseReviewButton(button: JapaneseReviewButton): ReviewRating {
  return RATING_BY_BUTTON[button]
}

export function dueReviewProgress(
  progress: ReadonlyMap<string, ReviewProgress>,
  today: LocalDate,
): ReviewProgress[] {
  return [...progress.values()]
    .filter((entry) => isDue(entry, today))
    .sort(
      (left, right) =>
        (left.nextReview ?? '').localeCompare(right.nextReview ?? '') ||
        left.id.localeCompare(right.id),
    )
}

export function buildDueReviewQueue<T extends { id: string }>(
  items: readonly T[],
  progress: ReadonlyMap<string, ReviewProgress>,
  today: LocalDate,
): T[] {
  const byId = new Map(items.map((item) => [item.id, item]))
  return dueReviewProgress(progress, today)
    .map((entry) => byId.get(entry.id))
    .filter((item): item is T => item !== undefined)
}
