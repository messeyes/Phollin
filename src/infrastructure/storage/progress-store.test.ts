import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import type { ReviewProgress } from '../../domain/review'
import { db } from './db'
import { loadProgress, replaceProgress, saveProgress } from './progress-store'

const SAVED: ReviewProgress = {
  id: 'fr:chat:NOUN',
  ease: 2.5,
  interval: 3,
  repetitions: 2,
  nextReview: '2026-12-16',
  introducedOn: '2026-12-13',
}

beforeEach(async () => {
  await db.progress.clear()
})

afterAll(async () => {
  await db.delete()
})

describe('progresso no IndexedDB', () => {
  it('começa vazio', async () => {
    expect((await loadProgress()).size).toBe(0)
  })

  it('salva e lê o progresso pelo id', async () => {
    await saveProgress(SAVED)

    const loaded = await loadProgress()

    expect(loaded.get('fr:chat:NOUN')).toEqual(SAVED)
  })

  it('substitui o progresso da mesma palavra', async () => {
    await saveProgress(SAVED)
    await saveProgress({ ...SAVED, ease: 2.3, repetitions: 0 })

    const loaded = await loadProgress()

    expect(loaded.size).toBe(1)
    expect(loaded.get('fr:chat:NOUN')?.ease).toBe(2.3)
    expect(loaded.get('fr:chat:NOUN')?.repetitions).toBe(0)
  })

  it('carrega várias palavras de uma vez', async () => {
    await saveProgress(SAVED)
    await saveProgress({ ...SAVED, id: 'fr:maison:NOUN' })

    expect((await loadProgress()).size).toBe(2)
  })

  it('substitui todo o progresso', async () => {
    await saveProgress(SAVED)
    const newProgress = { ...SAVED, id: 'fr:maison:NOUN', ease: 2.7 }

    await replaceProgress([newProgress])

    const loaded = await loadProgress()
    expect(loaded.size).toBe(1)
    expect(loaded.get('fr:maison:NOUN')).toEqual(newProgress)
  })

  it('substitui o progresso por uma lista vazia', async () => {
    await saveProgress(SAVED)

    await replaceProgress([])

    expect((await loadProgress()).size).toBe(0)
  })
})
