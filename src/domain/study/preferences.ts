import type { LanguageLevel } from '../vocabulary'

export const MAX_FLASHCARDS_PER_SESSION = 100
export const MIN_FLASHCARDS_PER_SESSION = 1

export interface FlashcardPreferences {
  level: LanguageLevel | 'ALL'
  perSession: number
}

export const DEFAULT_FLASHCARD_PREFERENCES: FlashcardPreferences = {
  level: 'ALL',
  perSession: 10,
}
