import Dexie, { type Table } from 'dexie'
import type { ReviewProgress } from '../domain/review'
import type { VocabularyItem } from '../domain/vocabulary'
import type { StudyDay } from '../planner/planner'

interface FavoriteRow {
  id: string
}

interface SettingRow {
  key: string
  value: unknown
}

class PhollinDatabase extends Dexie {
  progress!: Table<ReviewProgress, string>
  customWords!: Table<VocabularyItem, string>
  favorites!: Table<FavoriteRow, string>
  settings!: Table<SettingRow, string>
  studyDays!: Table<StudyDay, string>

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
    this.version(3).stores({
      progress: 'id, nextReview, introducedOn',
      customWords: 'id, level, theme',
      favorites: 'id',
      settings: 'key',
      studyDays: 'date',
    })
  }
}

export const db = new PhollinDatabase()
