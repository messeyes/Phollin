import type { ReviewEvent } from '../domain/review'
import { db } from './db'

export async function logReview(
  wordId: string,
  rating: ReviewEvent['rating'],
  at: Date = new Date(),
): Promise<void> {
  await db.reviewEvents.add({ wordId, rating, at: at.toISOString() })
}

export async function loadReviewEvents(): Promise<ReviewEvent[]> {
  return db.reviewEvents.orderBy('at').toArray()
}
