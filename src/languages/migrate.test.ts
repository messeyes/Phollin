import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from '../infrastructure/storage/db'
import { migrateLegacyLanguageData } from './migrate'

beforeEach(async () => {
  await Promise.all([db.settings.clear(), db.dictionaryMeta.clear()])
})

afterAll(async () => {
  await db.delete()
})

describe('migração de dados legados do francês', () => {
  it('copia configurações sem apagar os originais', async () => {
    await db.settings.bulkPut([
      { key: 'flashcardLevel', value: 'B1' },
      { key: 'seenWords:flashcards:ALL', value: { merci: 123 } },
      { key: 'flashcardsPerSession', value: 20 },
    ])

    await migrateLegacyLanguageData()

    expect(await db.settings.get('flashcardLevel')).toEqual({
      key: 'flashcardLevel',
      value: 'B1',
    })
    expect(await db.settings.get('phollin:fr:flashcardLevel')).toEqual({
      key: 'phollin:fr:flashcardLevel',
      value: 'B1',
    })
    expect(await db.settings.get('phollin:fr:seenWords:flashcards:ALL')).toEqual({
      key: 'phollin:fr:seenWords:flashcards:ALL',
      value: { merci: 123 },
    })
    expect(await db.settings.get('phollin:fr:flashcardsPerSession')).toBeUndefined()
    expect(await db.settings.get('phollin:fr:legacyMigrationV1')).toEqual({
      key: 'phollin:fr:legacyMigrationV1',
      value: true,
    })
  })

  it('copia metadados do dicionário e é idempotente', async () => {
    await db.settings.put({ key: 'flashcardLevel', value: 'A1' })
    await db.dictionaryMeta.put({ key: 'dictionaryLevels', value: { merci: 'A1' } })

    await migrateLegacyLanguageData()
    await db.settings.put({ key: 'flashcardLevel', value: 'C1' })
    await migrateLegacyLanguageData()

    expect(await db.settings.get('phollin:fr:flashcardLevel')).toEqual({
      key: 'phollin:fr:flashcardLevel',
      value: 'A1',
    })
    expect(await db.dictionaryMeta.get('phollin:fr:dictionaryLevels')).toEqual({
      key: 'phollin:fr:dictionaryLevels',
      value: { merci: 'A1' },
    })
  })
})
