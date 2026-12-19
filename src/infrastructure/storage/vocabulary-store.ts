import type { VocabularyItem } from '../../domain/vocabulary'
import { db } from './db'

export async function loadCustomWords(): Promise<VocabularyItem[]> {
  return db.customWords.toArray()
}

export async function addCustomWords(words: readonly VocabularyItem[]): Promise<void> {
  if (words.length === 0) return

  await db.customWords.bulkPut([...words])
}

export async function loadFavorites(): Promise<Set<string>> {
  const rows = await db.favorites.toArray()

  return new Set(rows.map((row) => row.id))
}

export async function saveFavorite(id: string, favorite: boolean): Promise<void> {
  if (favorite) {
    await db.favorites.put({ id })
    return
  }

  await db.favorites.delete(id)
}
