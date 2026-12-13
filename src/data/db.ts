import Dexie, { type Table } from 'dexie'
import type { ReviewProgress } from '../domain/review'
import type { VocabularyItem } from '../domain/vocabulary'

interface FavoriteRow {
  id: string
}

class PhollinDatabase extends Dexie {
  progress!: Table<ReviewProgress, string>
  customWords!: Table<VocabularyItem, string>
  favorites!: Table<FavoriteRow, string>

  constructor() {
    super('phollin')
    this.version(1).stores({
      progress: 'id, nextReview, introducedOn',
    })
    this.version(2).stores({
      progress: 'id, nextReview, introducedOn',
      customWords: 'id, level, theme',
      favorites: 'id',
    })
  }
}

export const db = new PhollinDatabase()
