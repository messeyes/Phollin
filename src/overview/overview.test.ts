import { describe, expect, it } from 'vitest'
import type { ReviewEvent } from '../domain/review'
import {
  addMonths,
  buildMonthCalendar,
  buildSessions,
  canGoToNextMonth,
  canGoToPreviousMonth,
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

describe('calendário mensal', () => {
  it('monta dezembro de 2026 com preenchimento antes do dia 1', () => {
    const weeks = buildMonthCalendar(
      '2026-12',
      new Map([['2026-12-17', 9]]),
      '2026-12-31',
      '2026-10-05',
    )
    const days = weeks.flat()

    expect(weeks.every((week) => week.length === 7)).toBe(true)
    expect(days.filter(Boolean)).toHaveLength(31)
    const dec17 = days.find((cell) => cell?.date === '2026-12-17')
    expect(dec17?.count).toBe(9)
    expect(dec17?.level).toBe(2)
    expect(dec17?.active).toBe(true)
  })

  it('inclui o dia 29 em fevereiro bissexto', () => {
    const weeks = buildMonthCalendar('2028-02', new Map(), '2028-03-10', '2028-01-01')
    const dates = weeks.flat().filter(Boolean).map((cell) => cell?.date)

    expect(dates).toHaveLength(29)
    expect(dates.at(-1)).toBe('2028-02-29')
  })

  it('alinha mês que começa no domingo na última coluna da semana', () => {
    const weeks = buildMonthCalendar('2026-03', new Map(), TODAY, '2026-01-01')

    expect(weeks[0]?.slice(0, 6)).toEqual([null, null, null, null, null, null])
    expect(weeks[0]?.[6]?.date).toBe('2026-03-01')
  })

  it('desativa dias futuros e dias anteriores à entrada', () => {
    const weeks = buildMonthCalendar('2026-12', new Map(), TODAY, '2026-12-10')
    const days = weeks.flat().filter(Boolean)

    expect(days.find((cell) => cell?.date === '2026-12-09')?.active).toBe(false)
    expect(days.find((cell) => cell?.date === '2026-12-10')?.active).toBe(true)
    expect(days.find((cell) => cell?.date === '2026-12-14')?.active).toBe(true)
    expect(days.find((cell) => cell?.date === '2026-12-15')?.active).toBe(false)
    expect(days.find((cell) => cell?.date === TODAY)?.isToday).toBe(true)
  })

  it('classifica os níveis pelos limites', () => {
    expect([0, 1, 5, 6, 10, 11, 20, 21].map(heatLevel)).toEqual([
      0, 1, 1, 2, 2, 3, 3, 4,
    ])
  })
})

describe('limites de navegação entre meses', () => {
  it('atravessa a virada do ano', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2027-01', -1)).toBe('2026-12')
  })

  it('não volta antes do mês de entrada', () => {
    expect(canGoToPreviousMonth('2026-12', '2026-12-14')).toBe(false)
    expect(canGoToPreviousMonth('2027-01', '2026-12-14')).toBe(true)
  })

  it('não avança além do mês atual', () => {
    expect(canGoToNextMonth('2026-12', TODAY)).toBe(false)
    expect(canGoToNextMonth('2026-11', TODAY)).toBe(true)
  })
})
