import type { ReviewEvent } from '../../domain/review'
import type { LanguageCode } from '../../domain/language/config'
import { db } from './db'

export async function logReview(
  wordId: string,
  rating: ReviewEvent['rating'],
  at: Date = new Date(),
  language: LanguageCode = 'fr',
): Promise<void> {
  await db.reviewEvents.add({ wordId, rating, at: at.toISOString(), language })
}

export async function loadReviewEvents(): Promise<ReviewEvent[]> {
  return db.reviewEvents.orderBy('at').toArray()
}
