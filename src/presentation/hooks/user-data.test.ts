import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from '../../infrastructure/storage/db'
import { parseUserData, serializeUserData } from './user-data'

beforeEach(async () => {
  await Promise.all([
    db.progress.clear(),
    db.customWords.clear(),
    db.favorites.clear(),
    db.settings.clear(),
    db.studyDays.clear(),
    db.decks.clear(),
    db.reviewEvents.clear(),
    db.listeningResources.clear(),
    db.slangEntries.clear(),
    db.quizSessions.clear(),
  ])
})

afterAll(async () => {
  await db.delete()
})

describe('dados do usuário', () => {
  it('exporta e importa todos os dados', async () => {
    await db.progress.put({
      id: 'fr:bonjour:INTJ',
      ease: 2.5,
      interval: 1,
      repetitions: 1,
      nextReview: '2026-12-15',
      introducedOn: '2026-12-14',
    })
    await db.customWords.put({
      id: 'fr:teste:OTHER',
      language: 'fr',
      lemma: 'teste',
      partOfSpeech: 'OTHER',
      translations: ['teste'],
      register: 'neutral',
      level: 'PERSONAL',
      theme: 'personalizado',
      source: 'meu-texto',
    })
    await db.favorites.put({ id: 'fr:bonjour:INTJ' })
    await db.settings.put({ key: 'dailyGoal', value: 30 })
    await db.studyDays.put({ date: '2026-12-14', cards: 5, goal: 20 })
    await db.decks.put({
      id: 'personal:teste',
      name: 'Teste',
      description: 'Baralho de teste.',
      kind: 'personal',
      wordIds: ['fr:bonjour:INTJ'],
    })
    await db.reviewEvents.add({
      wordId: 'fr:bonjour:INTJ',
      rating: 'good',
      at: '2026-12-14T10:00:00.000Z',
    })
    await db.listeningResources.put({
      id: 'listening:teste',
      title: 'Meu recurso',
      description: 'Recurso de teste.',
      kind: 'youtube',
      level: 'A2',
      url: 'https://example.com/video',
      source: 'Exemplo',
    })
    await db.slangEntries.put({
      id: 'slang:teste',
      expression: 'ça marche',
      meaning: 'tudo bem',
      example: 'Ça marche !',
    })
    await db.quizSessions.add({
      at: '2026-12-14T10:05:00.000Z',
      language: 'fr',
      level: 'A1',
      mode: 'quiz',
      correct: 3,
      wrong: 1,
    })

    const parsed = parseUserData(await serializeUserData())

    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return

    expect(parsed.data.progress).toHaveLength(1)
    expect(parsed.data.customWords).toHaveLength(1)
    expect(parsed.data.favorites).toEqual(['fr:bonjour:INTJ'])
    expect(parsed.data.settings).toEqual([{ key: 'dailyGoal', value: 30 }])
    expect(parsed.data.studyDays).toHaveLength(1)
    expect(parsed.data.decks).toHaveLength(1)
    expect(parsed.data.reviewEvents).toHaveLength(1)
    expect(parsed.data.listeningResources).toHaveLength(1)
    expect(parsed.data.slangEntries).toHaveLength(1)
    expect(parsed.data.quizSessions).toEqual([
      expect.objectContaining({ language: 'fr', level: 'A1', mode: 'quiz', correct: 3, wrong: 1 }),
    ])
  })

  it('recusa versão desconhecida e favoritos duplicados', () => {
    expect(parseUserData('{"version":2}').ok).toBe(false)

    const duplicated = JSON.stringify({
      version: 1,
      progress: [],
      customWords: [],
      favorites: ['a', 'a'],
      settings: [],
      studyDays: [],
      decks: [],
      reviewEvents: [],
    })

    expect(parseUserData(duplicated).ok).toBe(false)
  })

  it('aceita exportações antigas sem recursos de listening', () => {
    const old = JSON.stringify({
      version: 1,
      progress: [],
      customWords: [],
      favorites: [],
      settings: [],
      studyDays: [],
      decks: [],
      reviewEvents: [],
    })

    const parsed = parseUserData(old)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.data.listeningResources).toEqual([])
    expect(parsed.data.slangEntries).toEqual([])
    expect(parsed.data.quizSessions).toEqual([])
  })
})
