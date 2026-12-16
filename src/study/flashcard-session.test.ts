import { describe, expect, it } from 'vitest'
import type { ReviewProgress } from '../domain/review'
import type { Level, VocabularyItem } from '../domain/vocabulary'
import { buildFlashcardSession } from './session'

function item(id: string, level: Level = 'A1'): VocabularyItem {
  return {
    id,
    language: 'fr',
    lemma: id,
    partOfSpeech: 'NOUN',
    translations: [id],
    register: 'neutral',
    level,
    theme: 'teste',
    source: 'teste',
  }
}

function progress(id: string, repetitions: number, ease: number): ReviewProgress {
  return { id, repetitions, ease, interval: 0 }
}

describe('buildFlashcardSession', () => {
  it('gera cards únicos na quantidade configurada', () => {
    const vocabulary = [item('a'), item('b'), item('c'), item('d')]

    const session = buildFlashcardSession(vocabulary, new Map(), 3, () => 0.5)

    expect(session).toHaveLength(3)
    expect(new Set(session.map((entry) => entry.id)).size).toBe(3)
  })

  it('usa todas as palavras quando há menos cards que o limite', () => {
    const vocabulary = [item('a', 'C2'), item('b', 'C2')]

    const session = buildFlashcardSession(vocabulary, new Map(), 10, () => 0.5)

    expect(session.map((entry) => entry.id)).toEqual(['a', 'b'])
  })

  it('prioriza palavras com menos progresso', () => {
    const vocabulary = [item('a'), item('b'), item('c')]
    const progressById = new Map([
      ['a', progress('a', 5, 3)],
      ['c', progress('c', 1, 2.5)],
    ])

    const session = buildFlashcardSession(vocabulary, progressById, 3, () => 0.5)

    expect(session.map((entry) => entry.id)).toEqual(['b', 'c', 'a'])
  })

  it('retorna vazio quando não há palavras no nível', () => {
    expect(buildFlashcardSession([], new Map(), 10)).toEqual([])
  })
})
