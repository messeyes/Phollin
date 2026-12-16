import { describe, expect, it } from 'vitest'
import type { ReviewProgress } from '../domain/review'
import type { VocabularyItem } from '../domain/vocabulary'
import { buildDeckSelection, buildDeckSession } from './session'

const TODAY = '2026-12-14'

function word(id: string, overrides: Partial<VocabularyItem> = {}): VocabularyItem {
  return {
    id,
    language: 'fr',
    lemma: id,
    partOfSpeech: 'OTHER',
    translations: [id],
    register: 'neutral',
    level: 'A1',
    theme: 'teste',
    source: 'teste',
    ...overrides,
  }
}

function progress(id: string, overrides: Partial<ReviewProgress> = {}): ReviewProgress {
  return {
    id,
    ease: 2.5,
    interval: 1,
    repetitions: 1,
    nextReview: TODAY,
    ...overrides,
  }
}

describe('buildDeckSession', () => {
  it('inclui apenas palavras do baralho, revisões primeiro', () => {
    const vocabulary = [
      word('fr:a:OTHER', { theme: 'baralho' }),
      word('fr:b:OTHER', { theme: 'baralho' }),
      word('fr:c:OTHER', { theme: 'fora' }),
    ]
    const progressById = new Map([['fr:a:OTHER', progress('fr:a:OTHER')]])

    const session = buildDeckSession(
      vocabulary,
      ['fr:a:OTHER', 'fr:b:OTHER'],
      progressById,
      TODAY,
    )

    expect(session.map((item) => item.id)).toEqual(['fr:a:OTHER', 'fr:b:OTHER'])
  })

  it('exclui revisões futuras', () => {
    const vocabulary = [word('fr:a:OTHER'), word('fr:b:OTHER')]
    const progressById = new Map([
      ['fr:a:OTHER', progress('fr:a:OTHER')],
      ['fr:b:OTHER', progress('fr:b:OTHER', { nextReview: '2026-12-15' })],
    ])

    const session = buildDeckSession(
      vocabulary,
      ['fr:a:OTHER', 'fr:b:OTHER'],
      progressById,
      TODAY,
    )

    expect(session.map((item) => item.id)).toEqual(['fr:a:OTHER'])
  })

  it('desconta os cartões novos introduzidos hoje em qualquer baralho', () => {
    const vocabulary = Array.from({ length: 12 }, (_, index) =>
      word(`fr:novo${index}:OTHER`),
    )
    const progressById = new Map(
      vocabulary.slice(0, 4).map((item) => [
        item.id,
        progress(item.id, { nextReview: '2026-12-20', introducedOn: TODAY }),
      ]),
    )

    const session = buildDeckSession(
      vocabulary,
      vocabulary.map((item) => item.id),
      progressById,
      TODAY,
    )

    expect(session).toHaveLength(6)
  })

  it('respeita os limites diários', () => {
    const vocabulary = Array.from({ length: 30 }, (_, index) =>
      word(`fr:palavra${index}:OTHER`),
    )
    const progressById = new Map(
      vocabulary.slice(0, 25).map((item) => [
        item.id,
        progress(item.id, { nextReview: '2026-12-01' }),
      ]),
    )

    const session = buildDeckSession(
      vocabulary,
      vocabulary.map((item) => item.id),
      progressById,
      TODAY,
      { reviews: 20, newCards: 10 },
    )

    expect(session).toHaveLength(25)
  })

  it('devolve vazio quando o baralho não tem cartões', () => {
    expect(buildDeckSession([], [], new Map(), TODAY)).toEqual([])
  })
})

describe('buildDeckSelection', () => {
  it('amostra sem repetição e prioriza os cartões não dominados', () => {
    const vocabulary = Array.from({ length: 6 }, (_, index) =>
      word(`fr:p${index}:OTHER`),
    )
    const ids = vocabulary.map((item) => item.id)
    const progressById = new Map([
      ['fr:p0:OTHER', progress('fr:p0:OTHER', { repetitions: 10 })],
      ['fr:p1:OTHER', progress('fr:p1:OTHER', { repetitions: 8 })],
    ])

    const session = buildDeckSelection(vocabulary, ids, progressById, 3, () => 0.5)

    expect(session).toHaveLength(3)
    expect(new Set(session.map((item) => item.id)).size).toBe(3)
    expect(session.every((item) => !progressById.has(item.id))).toBe(true)
  })
})
