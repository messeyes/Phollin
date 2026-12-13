import { describe, expect, it } from 'vitest'
import { addDays, parseLocalDate, toLocalDate, todayLocal } from './dates'

describe('toLocalDate', () => {
  it('usa os componentes locais da data', () => {
    expect(toLocalDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })

  it('preenche mês e dia com zero à esquerda', () => {
    expect(toLocalDate(new Date(2026, 8, 9))).toBe('2026-09-09')
  })
})

describe('parseLocalDate', () => {
  it('cria uma data local à meia-noite', () => {
    const date = parseLocalDate('2026-02-28')

    expect(date.getFullYear()).toBe(2026)
    expect(date.getMonth()).toBe(1)
    expect(date.getDate()).toBe(28)
    expect(date.getHours()).toBe(0)
  })
})

describe('addDays', () => {
  it('atravessa o fim do mês', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01')
  })

  it('atravessa o fim do ano', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })

  it('respeita o ano bissexto', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01')
  })

  it('aceita zero e valores negativos', () => {
    expect(addDays('2026-12-13', 0)).toBe('2026-12-13')
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31')
  })
})

describe('todayLocal', () => {
  it('usa o dia local do momento informado', () => {
    expect(todayLocal(new Date(2026, 11, 13, 0, 0))).toBe('2026-12-13')
    expect(todayLocal(new Date(2026, 11, 13, 23, 59))).toBe('2026-12-13')
  })
})
