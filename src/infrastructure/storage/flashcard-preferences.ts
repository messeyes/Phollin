import type { LanguageLevel } from '../../domain/vocabulary'
import { languageKey, LANGUAGES, type LanguageCode } from '../../domain/language/config'
import { db } from './db'

export interface FlashcardPreferences {
  level: LanguageLevel | 'ALL'
  perSession: number
}

export const DEFAULT_FLASHCARD_PREFERENCES: FlashcardPreferences = {
  level: 'ALL',
  perSession: 10,
}

export async function loadFlashcardPreferences(
  language: LanguageCode = 'fr',
): Promise<FlashcardPreferences> {
  const levelKey = languageKey(language, 'flashcardLevel')
  let level = await db.settings.get(levelKey)
  if (!level && language === 'fr') level = await db.settings.get('flashcardLevel')
  const perSession = await db.settings.get('flashcardsPerSession')
  const savedLevel = level?.value
  const levels: readonly string[] = LANGUAGES[language].levels

  return {
    level:
      savedLevel === 'ALL' || (typeof savedLevel === 'string' && levels.includes(savedLevel))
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

export async function saveFlashcardPreferences(
  preferences: FlashcardPreferences,
  language: LanguageCode = 'fr',
): Promise<void> {
  await db.settings.bulkPut([
    { key: languageKey(language, 'flashcardLevel'), value: preferences.level },
    { key: 'flashcardsPerSession', value: preferences.perSession },
  ])
}
