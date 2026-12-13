import { describe, expect, it } from 'vitest'
import {
  initialProgress,
  isDue,
  MIN_EASE,
  schedule,
  type ReviewProgress,
} from './review'

const TODAY = '2026-12-13'

function makeProgress(overrides: Partial<ReviewProgress> = {}): ReviewProgress {
  return { ...initialProgress('fr:maison:NOUN'), ...overrides }
}

describe('initialProgress', () => {
  it('começa com ease 2.5, intervalo 0, repetições 0 e sem data de revisão', () => {
    expect(initialProgress('fr:maison:NOUN')).toEqual({
      id: 'fr:maison:NOUN',
      ease: 2.5,
      interval: 0,
      repetitions: 0,
    })
  })
})

describe('De novo', () => {
  it('zera repetições e intervalo, reduz o ease e agenda para hoje', () => {
    const result = schedule(
      makeProgress({ repetitions: 5, interval: 30 }),
      'again',
      TODAY,
    )

    expect(result.repetitions).toBe(0)
    expect(result.interval).toBe(0)
    expect(result.ease).toBeCloseTo(2.3)
    expect(result.nextReview).toBe(TODAY)
  })

  it('respeita o ease mínimo de 1.3', () => {
    const result = schedule(makeProgress({ ease: 1.4 }), 'again', TODAY)

    expect(result.ease).toBe(MIN_EASE)
    expect(schedule(result, 'again', TODAY).ease).toBe(MIN_EASE)
  })
})

describe('Difícil', () => {
  it('a partir de um cartão novo usa intervalo 1 e repetições 1', () => {
    const result = schedule(makeProgress(), 'hard', TODAY)

    expect(result.interval).toBe(1)
    expect(result.repetitions).toBe(1)
    expect(result.ease).toBeCloseTo(2.35)
    expect(result.nextReview).toBe('2026-12-14')
  })

  it('mantém as repetições e aumenta o intervalo em 20%', () => {
    const result = schedule(
      makeProgress({ repetitions: 3, interval: 10 }),
      'hard',
      TODAY,
    )

    expect(result.interval).toBe(12)
    expect(result.repetitions).toBe(3)
    expect(result.ease).toBeCloseTo(2.35)
    expect(result.nextReview).toBe('2026-12-25')
  })

  it('com intervalo zero usa 1 dia, mesmo já tendo repetições', () => {
    const result = schedule(
      makeProgress({ repetitions: 2, interval: 0 }),
      'hard',
      TODAY,
    )

    expect(result.interval).toBe(1)
    expect(result.repetitions).toBe(2)
  })

  it('arredonda o intervalo e nunca deixa abaixo de 1', () => {
    expect(schedule(makeProgress({ interval: 7 }), 'hard', TODAY).interval).toBe(8)
    expect(schedule(makeProgress({ interval: 1 }), 'hard', TODAY).interval).toBe(1)
  })

  it('respeita o ease mínimo de 1.3', () => {
    expect(schedule(makeProgress({ ease: 1.4 }), 'hard', TODAY).ease).toBe(MIN_EASE)
  })
})

describe('Sei', () => {
  it('a partir de um cartão novo usa intervalo 1 e repetições 1', () => {
    const result = schedule(makeProgress(), 'good', TODAY)

    expect(result.interval).toBe(1)
    expect(result.repetitions).toBe(1)
    expect(result.ease).toBe(2.5)
    expect(result.nextReview).toBe('2026-12-14')
  })

  it('na segunda repetição usa intervalo 3', () => {
    const result = schedule(
      makeProgress({ repetitions: 1, interval: 1 }),
      'good',
      TODAY,
    )

    expect(result.interval).toBe(3)
    expect(result.repetitions).toBe(2)
    expect(result.nextReview).toBe('2026-12-16')
  })

  it('depois multiplica o intervalo pelo ease', () => {
    const result = schedule(
      makeProgress({ repetitions: 2, interval: 3 }),
      'good',
      TODAY,
    )

    expect(result.interval).toBe(8)
    expect(result.repetitions).toBe(3)
    expect(result.nextReview).toBe('2026-12-21')
  })

  it('arredonda o resultado da multiplicação', () => {
    const result = schedule(
      makeProgress({ repetitions: 2, interval: 3, ease: 2.3 }),
      'good',
      TODAY,
    )

    expect(result.interval).toBe(7)
  })

  it('usa no mínimo 1 dia de intervalo no cálculo', () => {
    const result = schedule(
      makeProgress({ repetitions: 2, interval: 0 }),
      'good',
      TODAY,
    )

    expect(result.interval).toBe(3)
  })

  it('não altera o ease', () => {
    const result = schedule(
      makeProgress({ repetitions: 2, interval: 3, ease: 2.3 }),
      'good',
      TODAY,
    )

    expect(result.ease).toBe(2.3)
  })
})

describe('Fácil', () => {
  it('a partir de um cartão novo usa intervalo 1, repetições 1 e aumenta o ease', () => {
    const result = schedule(makeProgress(), 'easy', TODAY)

    expect(result.interval).toBe(1)
    expect(result.repetitions).toBe(1)
    expect(result.ease).toBeCloseTo(2.65)
    expect(result.nextReview).toBe('2026-12-14')
  })

  it('na segunda repetição usa intervalo 4', () => {
    const result = schedule(
      makeProgress({ repetitions: 1, interval: 1 }),
      'easy',
      TODAY,
    )

    expect(result.interval).toBe(4)
    expect(result.repetitions).toBe(2)
    expect(result.nextReview).toBe('2026-12-17')
  })

  it('usa o ease anterior ao aumento no cálculo do intervalo', () => {
    const result = schedule(
      makeProgress({ repetitions: 2, interval: 3 }),
      'easy',
      TODAY,
    )

    expect(result.interval).toBe(10)
    expect(result.repetitions).toBe(3)
    expect(result.ease).toBeCloseTo(2.65)
    expect(result.nextReview).toBe('2026-12-23')
  })
})

describe('datas', () => {
  it('agenda a próxima revisão atravessando o fim do ano', () => {
    const result = schedule(makeProgress(), 'good', '2026-12-31')

    expect(result.nextReview).toBe('2027-01-01')
  })

  it('marca a data local em que o cartão foi introduzido', () => {
    const result = schedule(makeProgress(), 'good', TODAY)

    expect(result.introducedOn).toBe(TODAY)
  })

  it('mantém a data original de introdução nas revisões seguintes', () => {
    const introduced = schedule(makeProgress(), 'good', '2026-12-10')
    const result = schedule(introduced, 'good', TODAY)

    expect(result.introducedOn).toBe('2026-12-10')
  })

  it('não altera o progresso original', () => {
    const original = makeProgress({ repetitions: 2, interval: 3 })
    const snapshot = { ...original }

    schedule(original, 'easy', TODAY)

    expect(original).toEqual(snapshot)
  })
})

describe('isDue', () => {
  it('cartão novo não está vencido', () => {
    expect(isDue(makeProgress(), TODAY)).toBe(false)
  })

  it('vence no próprio dia agendado', () => {
    expect(isDue(makeProgress({ nextReview: TODAY }), TODAY)).toBe(true)
  })

  it('vence quando está atrasado', () => {
    expect(isDue(makeProgress({ nextReview: '2026-12-10' }), TODAY)).toBe(true)
  })

  it('não vence antes da data agendada', () => {
    expect(isDue(makeProgress({ nextReview: '2026-12-14' }), TODAY)).toBe(false)
  })
})
