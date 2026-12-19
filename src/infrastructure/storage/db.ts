import Dexie, { type Table } from 'dexie'
import type { Deck } from '../../domain/deck'
import type { ListeningResource } from '../../domain/listening'
import type { ReviewEvent, ReviewProgress } from '../../domain/review'
import type { SlangEntry } from '../../domain/slang'
import type { DictionaryEntryRow, DictionaryKeyRow } from '../../domain/wiktionary'
import type { VocabularyItem } from '../../domain/vocabulary'
import type { StudyDay } from '../../domain/study-plan/planner'
import type { QuizSessionRecord } from '../../domain/quiz'

interface FavoriteRow {
  id: string
}

interface SettingRow {
  key: string
  value: unknown
}

export class PhollinDatabase extends Dexie {
  progress!: Table<ReviewProgress, string>
  customWords!: Table<VocabularyItem, string>
  favorites!: Table<FavoriteRow, string>
  settings!: Table<SettingRow, string>
  studyDays!: Table<StudyDay, string>
  decks!: Table<Deck, string>
  reviewEvents!: Table<ReviewEvent, number>
  listeningResources!: Table<ListeningResource, string>
  slangEntries!: Table<SlangEntry, string>
  dictionaryEntries!: Table<DictionaryEntryRow, string>
  dictionaryStageEntries!: Table<DictionaryEntryRow, string>
  dictionaryIndex!: Table<DictionaryKeyRow, [string, string]>
  dictionaryMeta!: Table<SettingRow, string>
  quizSessions!: Table<QuizSessionRecord, number>

  constructor(name = 'phollin') {
    super(name)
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
    this.version(9)
      .stores({
        progress: 'id, nextReview, introducedOn',
        customWords: 'id, level, theme',
        favorites: 'id',
        settings: 'key',
        studyDays: 'date',
        decks: 'id, kind',
        reviewEvents: '++id, wordId, at',
        listeningResources: 'id, kind',
        dictionaryEntries: 'id, normalized, *searchKeys, level',
        dictionaryStageEntries: 'id, normalized, *searchKeys, level',
        dictionaryIndex: 'key, [key+entryId]',
        dictionaryMeta: 'key',
      })
      .upgrade(async (tx) => {
        await tx.table('dictionaryIndex').clear()

        const normalize = (value: string) =>
          value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr').trim()
        const customWords = (await tx.table('customWords').toArray()) as VocabularyItem[]
        const favorites = (await tx.table('favorites').toArray()) as FavoriteRow[]
        const progress = (await tx.table('progress').toArray()) as ReviewProgress[]
        const reviewEvents = (await tx.table('reviewEvents').toArray()) as ReviewEvent[]
        const decks = (await tx.table('decks').toArray()) as Deck[]
        const mapping = new Map<string, string>()

        for (const word of customWords) {
          if (word.source !== 'wiktionary' || typeof word.lemma !== 'string') continue
          const oldId = `wikt:${normalize(word.lemma)}:${word.partOfSpeech}`
          const newId = `wikt:${word.lemma.trim()}:${word.partOfSpeech}`
          if (word.id === oldId && newId !== oldId) mapping.set(oldId, newId)
        }

        if (mapping.size === 0) return

        for (const [oldId, newId] of mapping) {
          const word = customWords.find((item) => item.id === oldId)
          if (word) {
            const existing = await tx.table('customWords').get(newId)
            if (!existing) await tx.table('customWords').put({ ...word, id: newId })
            await tx.table('customWords').delete(oldId)
          }
        }
        for (const favorite of favorites) {
          const newId = mapping.get(favorite.id)
          if (!newId) continue
          await tx.table('favorites').delete(favorite.id)
          await tx.table('favorites').put({ id: newId })
        }
        for (const item of progress) {
          const newId = mapping.get(item.id)
          if (!newId) continue
          const existing = await tx.table('progress').get(newId)
          if (!existing) await tx.table('progress').put({ ...item, id: newId })
          await tx.table('progress').delete(item.id)
        }
        for (const event of reviewEvents) {
          const newId = mapping.get(event.wordId)
          if (!newId) continue
          await tx.table('reviewEvents').put({ ...event, wordId: newId })
        }
        for (const deck of decks) {
          if (!deck.wordIds.some((id) => mapping.has(id))) continue
          await tx.table('decks').put({
            ...deck,
            wordIds: deck.wordIds.map((id) => mapping.get(id) ?? id),
          })
        }
      })

    this.version(10).stores({
      progress: 'id, nextReview, introducedOn',
      customWords: 'id, level, theme',
      favorites: 'id',
      settings: 'key',
      studyDays: 'date',
      decks: 'id, kind',
      reviewEvents: '++id, wordId, at',
      listeningResources: 'id, kind',
      slangEntries: 'id',
      dictionaryEntries: 'id, normalized, *searchKeys, level',
      dictionaryStageEntries: 'id, normalized, *searchKeys, level',
      dictionaryIndex: 'key, [key+entryId]',
      dictionaryMeta: 'key',
    })
    this.version(11).stores({
      progress: 'id, nextReview, introducedOn',
      customWords: 'id, level, theme',
      favorites: 'id',
      settings: 'key',
      studyDays: 'date',
      decks: 'id, kind',
      reviewEvents: '++id, wordId, at',
      listeningResources: 'id, kind',
      slangEntries: 'id',
      dictionaryEntries: 'id, normalized, *searchKeys, level',
      dictionaryStageEntries: 'id, normalized, *searchKeys, level',
      dictionaryIndex: 'key, [key+entryId]',
      dictionaryMeta: 'key',
      quizSessions: '++id, at, language, level, mode',
    })
  }
}

export const db = new PhollinDatabase()
