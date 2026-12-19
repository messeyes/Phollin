import type { ReviewProgress } from '../../domain/review'
import { db } from './db'

export async function loadProgress(): Promise<Map<string, ReviewProgress>> {
  const rows = await db.progress.toArray()
  return new Map(rows.map((progress) => [progress.id, progress]))
}

export async function saveProgress(progress: ReviewProgress): Promise<void> {
  await db.progress.put(progress)
}

export async function replaceProgress(progress: readonly ReviewProgress[]): Promise<void> {
  await db.transaction('rw', db.progress, async () => {
    await db.progress.clear()
    await db.progress.bulkPut([...progress])
  })
}
