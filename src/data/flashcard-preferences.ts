import { LEVELS, type Level } from '../domain/vocabulary'
import { db } from './db'

export interface FlashcardPreferences {
  level: Level | 'ALL'
  perSession: number
}

export const DEFAULT_FLASHCARD_PREFERENCES: FlashcardPreferences = {
  level: 'ALL',
  perSession: 10,
}

export async function loadFlashcardPreferences(): Promise<FlashcardPreferences> {
  const [level, perSession] = await Promise.all([
    db.settings.get('flashcardLevel'),
    db.settings.get('flashcardsPerSession'),
  ])
  const savedLevel = level?.value

  return {
    level:
      savedLevel === 'ALL' || LEVELS.some((item) => item === savedLevel)
        ? (savedLevel as FlashcardPreferences['level'])
        : DEFAULT_FLASHCARD_PREFERENCES.level,
    perSession:
      typeof perSession?.value === 'number' &&
      Number.isInteger(perSession.value) &&
      perSession.value >= 1 &&
      perSession.value <= 100
        ? perSession.value
        : DEFAULT_FLASHCARD_PREFERENCES.perSession,
  }
}

export async function saveFlashcardPreferences(preferences: FlashcardPreferences): Promise<void> {
  await db.settings.bulkPut([
    { key: 'flashcardLevel', value: preferences.level },
    { key: 'flashcardsPerSession', value: preferences.perSession },
  ])
}
