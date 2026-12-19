import { addDays, type LocalDate } from './dates'
import type { Language } from './vocabulary'

const INITIAL_EASE = 2.5
export const MIN_EASE = 1.3
const AGAIN_EASE_PENALTY = 0.2
const HARD_EASE_PENALTY = 0.15
const EASY_EASE_BONUS = 0.15
const HARD_INTERVAL_FACTOR = 1.2
const EASY_INTERVAL_FACTOR = 1.3
const FIRST_INTERVAL = 1
const SECOND_GOOD_INTERVAL = 3
const SECOND_EASY_INTERVAL = 4

export type ReviewRating = 'again' | 'hard' | 'good' | 'easy'

export interface ReviewProgress {
  id: string
  ease: number
  interval: number
  repetitions: number
  nextReview?: LocalDate
  introducedOn?: LocalDate
}

export interface ReviewEvent {
  id?: number
  language?: Language
  wordId: string
  rating: ReviewRating
  at: string
}

export function initialProgress(id: string): ReviewProgress {
  return { id, ease: INITIAL_EASE, interval: 0, repetitions: 0 }
}

export function schedule(
  progress: ReviewProgress,
  rating: ReviewRating,
  today: LocalDate,
): ReviewProgress {
  const introducedOn = progress.introducedOn ?? today

  switch (rating) {
    case 'again': {
      const ease = Math.max(MIN_EASE, progress.ease - AGAIN_EASE_PENALTY)
      return {
        ...progress,
        ease,
        interval: 0,
        repetitions: 0,
        nextReview: today,
        introducedOn,
      }
    }
    case 'hard': {
      const ease = Math.max(MIN_EASE, progress.ease - HARD_EASE_PENALTY)
      const interval =
        progress.interval === 0
          ? FIRST_INTERVAL
          : Math.max(FIRST_INTERVAL, Math.round(progress.interval * HARD_INTERVAL_FACTOR))
      return {
        ...progress,
        ease,
        interval,
        repetitions: Math.max(progress.repetitions, 1),
        nextReview: addDays(today, interval),
        introducedOn,
      }
    }
    case 'good': {
      const interval =
        progress.repetitions === 0
          ? FIRST_INTERVAL
          : progress.repetitions === 1
            ? SECOND_GOOD_INTERVAL
            : Math.round(Math.max(progress.interval, FIRST_INTERVAL) * progress.ease)
      return {
        ...progress,
        interval,
        repetitions: progress.repetitions + 1,
        nextReview: addDays(today, interval),
        introducedOn,
      }
    }
    case 'easy': {
      const interval =
        progress.repetitions === 0
          ? FIRST_INTERVAL
          : progress.repetitions === 1
            ? SECOND_EASY_INTERVAL
            : Math.round(Math.max(progress.interval, FIRST_INTERVAL) * progress.ease * EASY_INTERVAL_FACTOR)
      return {
        ...progress,
        ease: progress.ease + EASY_EASE_BONUS,
        interval,
        repetitions: progress.repetitions + 1,
        nextReview: addDays(today, interval),
        introducedOn,
      }
    }
  }
}

export function isDue(progress: ReviewProgress, today: LocalDate): boolean {
  return progress.nextReview !== undefined && progress.nextReview <= today
}
