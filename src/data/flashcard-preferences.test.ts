import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import {
  DEFAULT_FLASHCARD_PREFERENCES,
  loadFlashcardPreferences,
  saveFlashcardPreferences,
} from './flashcard-preferences'

beforeEach(async () => {
  await db.settings.clear()
})

afterAll(async () => {
  await db.delete()
})

describe('preferências de flashcards', () => {
  it('persiste nível e quantidade', async () => {
    await saveFlashcardPreferences({ level: 'B1', perSession: 5 })

    expect(await loadFlashcardPreferences()).toEqual({ level: 'B1', perSession: 5 })
  })

  it('rejeita quantidade fora de 1 a 100', async () => {
    await db.settings.bulkPut([
      { key: 'flashcardLevel', value: 'A2' },
      { key: 'flashcardsPerSession', value: 101 },
    ])

    expect(await loadFlashcardPreferences()).toEqual({
      ...DEFAULT_FLASHCARD_PREFERENCES,
      level: 'A2',
    })
  })

  it('rejeita nível fora do CEFR', async () => {
    await db.settings.bulkPut([{ key: 'flashcardLevel', value: 'PERSONAL' }])

    expect(await loadFlashcardPreferences()).toEqual(DEFAULT_FLASHCARD_PREFERENCES)
  })
})
