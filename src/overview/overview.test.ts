import { describe, expect, it } from 'vitest'
import type { ReviewEvent } from '../domain/review'
import {
  buildHeatmap,
  buildSessions,
  currentStreak,
  heatLevel,
  longestStreak,
  reviewsByDay,
} from './overview'

const TODAY = '2026-12-14'

function event(at: Date, rating: ReviewEvent['rating'] = 'good'): ReviewEvent {
  return { wordId: 'fr:a:OTHER', rating, at: at.toISOString() }
}

function local(y: number, m: number, d: number, h = 9, min = 0): Date {
  return new Date(y, m - 1, d, h, min)
}

describe('reviewsByDay', () => {
  it('conta respostas por dia local', () => {
    const byDay = reviewsByDay([
      event(local(2026, 12, 14, 9)),
      event(local(2026, 12, 14, 22)),
      event(local(2026, 12, 13, 10)),
    ])

    expect(byDay.get('2026-12-14')).toBe(2)
    expect(byDay.get('2026-12-13')).toBe(1)
  })
})

describe('buildSessions', () => {
  it('separa sessões após 30 minutos parado', () => {
    const sessions = buildSessions([
      event(local(2026, 12, 14, 9, 0)),
      event(local(2026, 12, 14, 9, 20)),
      event(local(2026, 12, 14, 10, 5)),
    ])

    expect(sessions).toHaveLength(2)
    expect(sessions[0]?.cards).toBe(1)
    expect(sessions[1]?.cards).toBe(2)
  })

  it('devolve do mais recente para o mais antigo', () => {
    const sessions = buildSessions([
      event(local(2026, 12, 13, 9)),
      event(local(2026, 12, 14, 9)),
    ])

    expect(sessions[0]?.startedAt).toContain('2026-12-14')
  })
})

describe('sequências', () => {
  const byDay = new Map([
    ['2026-12-10', 3],
    ['2026-12-11', 1],
    ['2026-12-12', 4],
    ['2026-12-13', 2],
    ['2026-12-14', 5],
  ])

  it('conta dias seguidos incluindo hoje', () => {
    expect(currentStreak(byDay, TODAY)).toBe(5)
  })

  it('continua válida no dia seguinte ao último estudo', () => {
    const semHoje = new Map([...byDay].filter(([date]) => date !== TODAY))

    expect(currentStreak(semHoje, TODAY)).toBe(4)
  })

  it('zera depois de um dia inteiro sem estudar', () => {
    const antigo = new Map([['2026-12-12', 2]])

    expect(currentStreak(antigo, TODAY)).toBe(0)
  })

  it('encontra a maior sequência mesmo com intervalos', () => {
    expect(longestStreak(byDay)).toBe(5)
    expect(longestStreak(new Map([['2026-12-01', 1], ['2026-12-02', 1]]))).toBe(2)
  })
})

describe('heatmap', () => {
  it('tem 17 semanas de segunda a domingo e termina na semana de hoje', () => {
    const weeks = buildHeatmap(
      new Map([
        ['2026-12-14', 21],
        ['2026-12-13', 6],
      ]),
      TODAY,
    )

    expect(weeks).toHaveLength(17)
    expect(weeks.every((week) => week.length === 7)).toBe(true)
    expect(weeks.at(-1)?.[0]?.date).toBe('2026-12-14')
    expect(weeks.at(-1)?.[1]?.date).toBe('2026-12-15')
    expect(weeks.at(-1)?.[0]?.level).toBe(4)
    expect(weeks.at(-1)?.[6]?.date).toBe('2026-12-20')
    expect(weeks.at(-2)?.[6]?.level).toBe(2)
  })

  it('classifica os níveis pelos limites', () => {
    expect([0, 1, 5, 6, 10, 11, 20, 21].map(heatLevel)).toEqual([
      0, 1, 1, 2, 2, 3, 3, 4,
    ])
  })
})
