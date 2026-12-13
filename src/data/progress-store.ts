import type { ReviewProgress } from '../domain/review'
import { db } from './db'

export async function loadProgress(): Promise<Map<string, ReviewProgress>> {
  const rows = await db.progress.toArray()
  return new Map(rows.map((progress) => [progress.id, progress]))
}

export async function saveProgress(progress: ReviewProgress): Promise<void> {
  await db.progress.put(progress)
}
