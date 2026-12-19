import { describe, expect, it } from 'vitest'
import type { VocabularyItem } from '../vocabulary'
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
