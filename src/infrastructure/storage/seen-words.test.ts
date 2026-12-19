import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import type { VocabularyItem } from '../../domain/vocabulary'
import { db } from './db'
import { buildFreshWords, resetSeenWords } from './seen-words'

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

const pool = ['a', 'b', 'c', 'd', 'e'].map((id) => word(id))

beforeEach(async () => {
  await db.settings.clear()
})

afterAll(async () => {
  await db.delete()
})

describe('buildFreshWords', () => {
  it('não repete palavras em sessões seguidas e reinicia o ciclo por filtro', async () => {
    const first = await buildFreshWords('flashcards', 'A1', pool, 2, 10)
    const second = await buildFreshWords('flashcards', 'A1', pool, 2, 20)
    const third = await buildFreshWords('flashcards', 'A1', pool, 2, 30)

    const selected = [...first, ...second, ...third].map((entry) => entry.id)
    expect(new Set([...first, ...second].map((entry) => entry.id)).size).toBe(4)
    expect(third).toHaveLength(2)
    expect(selected).toHaveLength(6)
    expect(new Set(selected.slice(0, 4)).size).toBe(4)
  })

  it('separa o registro por contexto', async () => {
    await buildFreshWords('flashcards', 'A1', pool, 5, 10, () => 0)
    const quiz = await buildFreshWords('quiz', 'A1', pool, 5, 10, () => 0)

    expect(new Set(quiz.map((entry) => entry.id)).size).toBe(5)
  })

  it('limpa o ciclo quando todas as palavras do filtro já foram vistas', async () => {
    await buildFreshWords('flashcards', 'A1', pool, 5, 10, () => 0)
    const cycle = await buildFreshWords('flashcards', 'A1', pool, 5, 20, () => 0)

    expect(cycle).toHaveLength(5)
    expect(new Set(cycle.map((entry) => entry.id)).size).toBe(5)

    await resetSeenWords('flashcards', 'A1')
    const fresh = await buildFreshWords('flashcards', 'A1', pool, 5, 30, () => 0)
    expect(fresh).toHaveLength(5)
  })
})
