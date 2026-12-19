import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import type { VocabularyItem } from '../../domain/vocabulary'
import { db } from './db'
import { loadFlashcardPreferences } from './flashcard-preferences'
import { buildFreshWords } from './seen-words'

function word(id: string): VocabularyItem {
  return {
    id,
    language: 'fr',
    lemma: id,
    partOfSpeech: 'NOUN',
    translations: [id],
    register: 'neutral',
    level: 'A1',
    theme: 'teste',
    source: 'teste',
  }
}

beforeEach(async () => {
  await db.settings.clear()
})

afterAll(async () => {
  await db.delete()
})

describe('leitura de chaves legadas do armazenamento', () => {
  it('lê nível e quantidade antigos sem prefixo para o francês', async () => {
    await db.settings.bulkPut([
      { key: 'flashcardLevel', value: 'B1' },
      { key: 'flashcardsPerSession', value: 15 },
    ])

    expect(await loadFlashcardPreferences('fr')).toEqual({ level: 'B1', perSession: 15 })
  })

  it('lê o histórico de palavras vistas antigo sem prefixo para o francês', async () => {
    const pool = [word('a'), word('b'), word('c')]
    await db.settings.put({
      key: 'seenWords:flashcards:A1',
      value: { a: 10, b: 20 },
    })

    const selected = await buildFreshWords('flashcards', 'A1', pool, 2, 30, () => 0, 'fr')

    expect(selected.map((entry) => entry.id)).toEqual(['c', 'a'])
    expect(await db.settings.get('phollin:fr:seenWords:flashcards:A1')).toBeDefined()
  })
})
