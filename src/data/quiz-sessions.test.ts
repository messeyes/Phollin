import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { loadQuizSessions, saveQuizSession } from './quiz-sessions'

beforeEach(async () => {
  await db.quizSessions.clear()
})

afterAll(async () => {
  await db.delete()
})

describe('resultados de sessões de quiz', () => {
  it('salva data, idioma, nível, modo, acertos e erros', async () => {
    const id = await saveQuizSession({
      at: '2026-12-14T10:00:00.000Z',
      language: 'ja',
      level: 'N5',
      mode: 'free',
      correct: 7,
      wrong: 3,
    })

    expect(id).toBeGreaterThan(0)
    expect(await loadQuizSessions()).toEqual([
      {
        id,
        at: '2026-12-14T10:00:00.000Z',
        language: 'ja',
        level: 'N5',
        mode: 'free',
        correct: 7,
        wrong: 3,
      },
    ])
  })

  it('filtra por idioma e mantém ordem cronológica', async () => {
    await saveQuizSession({
      at: '2026-12-14T12:00:00.000Z',
      language: 'en',
      level: 'A2',
      mode: 'quiz',
      correct: 5,
      wrong: 5,
    })
    await saveQuizSession({
      at: '2026-12-14T09:00:00.000Z',
      language: 'fr',
      level: 'ALL',
      mode: 'quiz',
      correct: 8,
      wrong: 2,
    })

    expect((await loadQuizSessions('en')).map((row) => row.language)).toEqual(['en'])
    expect((await loadQuizSessions()).map((row) => row.at)).toEqual([
      '2026-12-14T09:00:00.000Z',
      '2026-12-14T12:00:00.000Z',
    ])
  })
})
