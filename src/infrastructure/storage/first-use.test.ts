import { describe, expect, it } from 'vitest'
import { resolveFirstUseAt } from './first-use'

describe('resolveFirstUseAt', () => {
  it('usa o mês atual para um usuário novo, sem revisões', () => {
    expect(resolveFirstUseAt(undefined, undefined, '2026-12-17')).toBe('2026-12-17')
  })

  it('usa a revisão mais antiga para um usuário existente', () => {
    expect(resolveFirstUseAt(undefined, '2026-03-08T10:30:00.000Z', '2026-12-17')).toBe(
      '2026-03-08',
    )
  })

  it('nunca sobrescreve um valor já salvo', () => {
    expect(resolveFirstUseAt('2026-05-02', '2026-03-08T10:30:00.000Z', '2026-12-17')).toBe(
      '2026-05-02',
    )
  })
})
