import { describe, expect, test } from 'vitest'
import type { ReviewProgress } from '../domain/review'
import type { VocabularyItem } from '../domain/vocabulary'
import {
  buildForecast,
  currentStreak,
  levelProgress,
  redistributeOverdue,
  type PlannerSettings,
  type StudyDay,
} from './planner'

function day(date: string, cards: number): StudyDay {
  return { date, cards, goal: 20 }
}

function progress(id: string, nextReview?: string): ReviewProgress {
  return { id, ease: 2.5, interval: 3, repetitions: 2, nextReview }
}

function word(id: string, level: VocabularyItem['level']): VocabularyItem {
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

const everyDay: PlannerSettings = { dailyGoal: 20, studyWeekdays: [0, 1, 2, 3, 4, 5, 6] }

describe('currentStreak', () => {
  test('conta dias consecutivos até ontem quando hoje ainda não foi estudado', () => {
    const days = [
      day('2026-12-11', 2),
      day('2026-12-12', 1),
      day('2026-12-13', 3),
      day('2026-12-14', 0),
    ]

    expect(currentStreak(days, '2026-12-14', everyDay)).toBe(3)
  })

  test('para na primeira lacuna', () => {
    const days = [day('2026-12-11', 2), day('2026-12-13', 3), day('2026-12-14', 0)]

    expect(currentStreak(days, '2026-12-14', everyDay)).toBe(1)
  })

  test('ignora dias fora dos dias de estudo', () => {
    const settings: PlannerSettings = { dailyGoal: 20, studyWeekdays: [1, 2, 3, 4, 5] }
    const days = [
      day('2026-12-11', 2),
      day('2026-12-12', 1),
      day('2026-12-13', 1),
      day('2026-12-14', 4),
    ]

    expect(currentStreak(days, '2026-12-14', settings)).toBe(2)
  })

  test('sem respostas retorna zero', () => {
    expect(currentStreak([], '2026-12-14', everyDay)).toBe(0)
  })
})

describe('buildForecast', () => {
  test('agrupa atrasos em hoje e conta os próximos dias', () => {
    const forecast = buildForecast(
      [
        progress('a', '2026-12-10'),
        progress('b', '2026-12-13'),
        progress('c', '2026-12-14'),
        progress('d', '2026-12-15'),
        progress('e', '2026-12-16'),
        progress('longe', '2027-01-10'),
        progress('sem-data'),
      ],
      '2026-12-14',
      4,
    )

    expect(forecast).toEqual([
      { date: '2026-12-14', count: 3 },
      { date: '2026-12-15', count: 1 },
      { date: '2026-12-16', count: 1 },
      { date: '2026-12-17', count: 0 },
    ])
  })
})

describe('levelProgress', () => {
  test('conta palavras iniciadas por nível', () => {
    const vocabulary = [
      word('fr:a:NOUN', 'A1'),
      word('fr:b:NOUN', 'A1'),
      word('fr:c:NOUN', 'A2'),
      word('fr:d:OTHER', 'PERSONAL'),
    ]
    const started = new Map([
      ['fr:a:NOUN', progress('fr:a:NOUN')],
      ['fr:d:OTHER', progress('fr:d:OTHER')],
    ])

    const result = levelProgress(vocabulary, started)

    expect(result.find((entry) => entry.level === 'A1')).toEqual({
      level: 'A1',
      started: 1,
      total: 2,
      percent: 50,
    })
    expect(result.find((entry) => entry.level === 'A2')).toEqual({
      level: 'A2',
      started: 0,
      total: 1,
      percent: 0,
    })
    expect(result.find((entry) => entry.level === 'PERSONAL')).toEqual({
      level: 'PERSONAL',
      started: 1,
      total: 1,
      percent: 100,
    })
  })
})

describe('redistributeOverdue', () => {
  test('mantém as primeiras revisões em hoje e espalha o excesso', () => {
    const overdue = Array.from({ length: 45 }, (_, index) =>
      progress(`p${String(index).padStart(2, '0')}`, '2026-12-10'),
    )
    const future = progress('futura', '2026-12-15')
    const { changes, preview } = redistributeOverdue([...overdue, future], '2026-12-14', 20)

    expect(preview).toEqual([
      { date: '2026-12-14', count: 20 },
      { date: '2026-12-15', count: 20 },
      { date: '2026-12-16', count: 6 },
    ])
    expect(changes).toHaveLength(25)
    expect(changes.filter((item) => item.nextReview === '2026-12-15')).toHaveLength(19)
    expect(changes.filter((item) => item.nextReview === '2026-12-16')).toHaveLength(6)
    expect(changes[0]).toMatchObject({ ease: 2.5, interval: 3, repetitions: 2 })
    expect(changes.some((item) => item.id === 'futura')).toBe(false)
  })

  test('sem atrasos não altera nada', () => {
    const { changes, preview } = redistributeOverdue(
      [progress('a', '2026-12-20')],
      '2026-12-14',
      20,
    )

    expect(changes).toEqual([])
    expect(preview).toEqual([{ date: '2026-12-14', count: 0 }])
  })
})
