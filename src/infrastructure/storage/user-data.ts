import type { UserDataImportResult } from '../../domain/user-data'
import { db } from './db'
import { parseUserDataShape } from './user-data-parsers'

const USER_DATA_VERSION = 1

export async function serializeUserData(now: Date = new Date()): Promise<string> {
  const [
    progress,
    customWords,
    favorites,
    settings,
    studyDays,
    decks,
    reviewEvents,
    listeningResources,
    slangEntries,
    quizSessions,
  ] = await Promise.all([
    db.progress.toArray(),
    db.customWords.toArray(),
    db.favorites.toArray(),
    db.settings.toArray(),
    db.studyDays.toArray(),
    db.decks.toArray(),
    db.reviewEvents.toArray(),
    db.listeningResources.toArray(),
    db.slangEntries.toArray(),
    db.quizSessions.toArray(),
  ])

  return JSON.stringify(
    {
      version: USER_DATA_VERSION,
      exportedAt: now.toISOString(),
      progress,
      customWords,
      favorites: favorites.map((favorite) => favorite.id),
      settings,
      studyDays,
      decks,
      reviewEvents,
      listeningResources,
      slangEntries,
      quizSessions,
    },
    null,
    2,
  )
}

export function parseUserData(text: string): UserDataImportResult {
  return parseUserDataShape(text)
}

export async function importUserData(text: string): Promise<UserDataImportResult> {
  const result = parseUserData(text)
  if (!result.ok) return result

  const { data } = result

  await db.transaction(
    'rw',
    [
      db.progress,
      db.customWords,
      db.favorites,
      db.settings,
      db.studyDays,
      db.decks,
      db.reviewEvents,
      db.listeningResources,
      db.slangEntries,
      db.quizSessions,
    ],
    async () => {
      await Promise.all([
        db.progress.clear(),
        db.customWords.clear(),
        db.favorites.clear(),
        db.settings.clear(),
        db.studyDays.clear(),
        db.decks.clear(),
        db.reviewEvents.clear(),
        db.listeningResources.clear(),
        db.slangEntries.clear(),
        db.quizSessions.clear(),
      ])

      await db.progress.bulkPut(data.progress)
      await db.customWords.bulkPut(data.customWords)
      await db.favorites.bulkPut(data.favorites.map((id) => ({ id })))
      await db.settings.bulkPut(data.settings)
      await db.studyDays.bulkPut(data.studyDays)
      await db.decks.bulkPut(data.decks)
      await db.reviewEvents.bulkPut(data.reviewEvents)
      await db.listeningResources.bulkPut(data.listeningResources)
      await db.slangEntries.bulkPut(data.slangEntries)
      await db.quizSessions.bulkPut(data.quizSessions)
    },
  )

  return result
}
