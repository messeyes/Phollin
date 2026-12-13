import Dexie, { type Table } from 'dexie'
import type { ReviewProgress } from '../domain/review'

class PhollinDatabase extends Dexie {
  progress!: Table<ReviewProgress, string>

  constructor() {
    super('phollin')
    this.version(1).stores({
      progress: 'id, nextReview, introducedOn',
    })
  }
}

export const db = new PhollinDatabase()
