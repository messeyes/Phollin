import Dexie, { type Table } from 'dexie'
import type { Deck } from '../domain/deck'
import type { ListeningResource } from '../domain/listening'
import type { ReviewEvent, ReviewProgress } from '../domain/review'
import type { DictionaryEntryRow, DictionaryKeyRow } from '../domain/wiktionary'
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
  decks!: Table<Deck, string>
  reviewEvents!: Table<ReviewEvent, number>
  listeningResources!: Table<ListeningResource, string>
  dictionaryEntries!: Table<DictionaryEntryRow, string>
  dictionaryIndex!: Table<DictionaryKeyRow, [string, string]>
  dictionaryMeta!: Table<SettingRow, string>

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
    this.version(4).stores({
      progress: 'id, nextReview, introducedOn',
      customWords: 'id, level, theme',
      favorites: 'id',
      settings: 'key',
      studyDays: 'date',
      decks: 'id, kind',
      reviewEvents: '++id, wordId, at',
    })
    this.version(5).stores({
      progress: 'id, nextReview, introducedOn',
      customWords: 'id, level, theme',
      favorites: 'id',
      settings: 'key',
      studyDays: 'date',
      decks: 'id, kind',
      reviewEvents: '++id, wordId, at',
      listeningResources: 'id, kind',
    })
    this.version(6).stores({
      progress: 'id, nextReview, introducedOn',
      customWords: 'id, level, theme',
      favorites: 'id',
      settings: 'key',
      studyDays: 'date',
      decks: 'id, kind',
      reviewEvents: '++id, wordId, at',
      listeningResources: 'id, kind',
      dictionaryEntries: 'id, normalized, searchKeys, level',
      dictionaryMeta: 'key',
    })
    this.version(7).stores({
      progress: 'id, nextReview, introducedOn',
      customWords: 'id, level, theme',
      favorites: 'id',
      settings: 'key',
      studyDays: 'date',
      decks: 'id, kind',
      reviewEvents: '++id, wordId, at',
      listeningResources: 'id, kind',
      dictionaryEntries: 'id, normalized, *searchKeys, level',
      dictionaryMeta: 'key',
    })
    this.version(8).stores({
      progress: 'id, nextReview, introducedOn',
      customWords: 'id, level, theme',
      favorites: 'id',
      settings: 'key',
      studyDays: 'date',
      decks: 'id, kind',
      reviewEvents: '++id, wordId, at',
      listeningResources: 'id, kind',
      dictionaryEntries: 'id, normalized, *searchKeys, level',
      dictionaryIndex: 'key, [key+entryId]',
      dictionaryMeta: 'key',
    })
  }
}

export const db = new PhollinDatabase()
