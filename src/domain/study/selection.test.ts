import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import type { VocabularyItem } from '../vocabulary'
import { db } from '../../infrastructure/storage/db'
import { buildFreshWords, resetSeenWords } from '../../infrastructure/storage/seen-words'
import { selectFreshWords } from './selection'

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

describe('selectFreshWords', () => {
  it('sorteia sem repetir dentro da sessão', () => {
    const result = selectFreshWords(pool, new Map(), 3, () => 0.4)
    expect(result.words).toHaveLength(3)
    expect(new Set(result.words.map((entry) => entry.id)).size).toBe(3)
  })

  it('prioriza palavras nunca vistas antes das já vistas', () => {
    const seen = new Map([
      ['a', 1],
      ['b', 2],
    ])
    const result = selectFreshWords(pool, seen, 4, () => 0.5)

    expect(result.words.slice(0, 3).map((entry) => entry.id).sort()).toEqual(['c', 'd', 'e'])
    expect(result.words[3].id).toBe('a')
  })

  it('ordena vistas há mais tempo antes das mais recentes', () => {
    const seen = new Map([
      ['a', 300],
      ['b', 100],
      ['c', 200],
    ])
    const result = selectFreshWords(pool, seen, 5, () => 0.5)

    expect(result.reset).toBe(false)
    expect(result.words.map((entry) => entry.id).slice(2)).toEqual(['b', 'c', 'a'])
  })

  it('sinaliza reinício quando todas as palavras já foram vistas', () => {
    const seen = new Map(pool.map((entry, index) => [entry.id, index]))
    const result = selectFreshWords(pool, seen, 2, () => 0.5)

    expect(result.reset).toBe(true)
    expect(result.words).toHaveLength(2)
  })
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
