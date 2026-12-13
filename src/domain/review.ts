import { addDays, type LocalDate } from './dates'

export const INITIAL_EASE = 2.5
export const MIN_EASE = 1.3

export type ReviewRating = 'again' | 'hard' | 'good' | 'easy'

export interface ReviewProgress {
  id: string
  ease: number
  interval: number
  repetitions: number
  nextReview?: LocalDate
}

export function initialProgress(id: string): ReviewProgress {
  return { id, ease: INITIAL_EASE, interval: 0, repetitions: 0 }
}

export function schedule(
  progress: ReviewProgress,
  rating: ReviewRating,
  today: LocalDate,
): ReviewProgress {
  switch (rating) {
    case 'again': {
      const ease = Math.max(MIN_EASE, progress.ease - 0.2)
      return { ...progress, ease, interval: 0, repetitions: 0, nextReview: today }
    }
    case 'hard': {
      const ease = Math.max(MIN_EASE, progress.ease - 0.15)
      const interval =
        progress.interval === 0 ? 1 : Math.max(1, Math.round(progress.interval * 1.2))
      return {
        ...progress,
        ease,
        interval,
        repetitions: Math.max(progress.repetitions, 1),
        nextReview: addDays(today, interval),
      }
    }
    case 'good': {
      const interval =
        progress.repetitions === 0
          ? 1
          : progress.repetitions === 1
            ? 3
            : Math.round(Math.max(progress.interval, 1) * progress.ease)
      return {
        ...progress,
        interval,
        repetitions: progress.repetitions + 1,
        nextReview: addDays(today, interval),
      }
    }
    case 'easy': {
      const interval =
        progress.repetitions === 0
          ? 1
          : progress.repetitions === 1
            ? 4
            : Math.round(Math.max(progress.interval, 1) * progress.ease * 1.3)
      return {
        ...progress,
        ease: progress.ease + 0.15,
        interval,
        repetitions: progress.repetitions + 1,
        nextReview: addDays(today, interval),
      }
    }
  }
}

export function isDue(progress: ReviewProgress, today: LocalDate): boolean {
  return progress.nextReview !== undefined && progress.nextReview <= today
}
