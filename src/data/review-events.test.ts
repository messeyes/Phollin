import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { loadReviewEvents, logReview } from './review-events'

beforeEach(async () => {
  await db.reviewEvents.clear()
})

afterAll(async () => {
  await db.delete()
})

describe('histórico de respostas', () => {
  it('começa vazio', async () => {
    expect(await loadReviewEvents()).toEqual([])
  })

  it('guarda palavra, nota e data e hora', async () => {
    const at = new Date('2026-12-14T10:30:00.000Z')

    await logReview('fr:maison:NOUN', 'good', at)

    const events = await loadReviewEvents()
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({
      wordId: 'fr:maison:NOUN',
      rating: 'good',
      at: '2026-12-14T10:30:00.000Z',
    })
  })

  it('mantém as respostas em ordem cronológica', async () => {
    await logReview('fr:a:NOUN', 'good', new Date('2026-12-14T08:00:00.000Z'))
    await logReview('fr:b:NOUN', 'again', new Date('2026-12-14T09:00:00.000Z'))

    expect((await loadReviewEvents()).map((event) => event.wordId)).toEqual([
      'fr:a:NOUN',
      'fr:b:NOUN',
    ])
  })
})
