import { describe, expect, it } from 'vitest'
import type { ReviewProgress } from '../domain/review'
import type { PartOfSpeech, VocabularyItem } from '../domain/vocabulary'
import {
  buildDailySession,
  buildFreeSession,
  buildQuizQuestion,
  buildSelectionSession,
  frenchText,
  pickDirection,
} from './session'

const TODAY = '2026-12-13'

function word(
  id: string,
  partOfSpeech: PartOfSpeech,
  translation: string,
  lemma = id,
  extra: Partial<VocabularyItem> = {},
): VocabularyItem {
  return {
    id,
    language: 'fr',
    lemma,
    partOfSpeech,
    translations: [translation],
    register: 'neutral',
    level: 'A1',
    theme: 'teste',
    source: 'teste',
    ...extra,
  }
}

function progress(id: string, overrides: Partial<ReviewProgress> = {}): ReviewProgress {
  return {
    id,
    ease: 2.5,
    interval: 1,
    repetitions: 1,
    nextReview: TODAY,
    ...overrides,
  }
}

function progressMap(entries: ReviewProgress[]): Map<string, ReviewProgress> {
  return new Map(entries.map((entry) => [entry.id, entry]))
}

function idsOf(cards: { item: VocabularyItem }[]): string[] {
  return cards.map((card) => card.item.id)
}

describe('frenchText', () => {
  it('junta o artigo com espaço quando não há apóstrofo', () => {
    const maison = word('fr:maison:NOUN', 'NOUN', 'casa', 'maison', {
      article: 'la',
      gender: 'feminine',
    })

    expect(frenchText(maison)).toBe('la maison')
  })

  it('junta o artigo com apóstrofo sem espaço', () => {
    const école = word('fr:école:NOUN', 'NOUN', 'escola', 'école', {
      article: "l'",
      gender: 'feminine',
    })

    expect(frenchText(école)).toBe("l'école")
  })

  it('usa só o lema quando não há artigo', () => {
    expect(frenchText(word('fr:parler:VERB', 'VERB', 'falar', 'parler'))).toBe('parler')
  })
})

describe('pickDirection', () => {
  it('sorteia francês→português abaixo de 0,5', () => {
    expect(pickDirection(() => 0)).toBe('fr-pt')
    expect(pickDirection(() => 0.499)).toBe('fr-pt')
  })

  it('sorteia português→francês a partir de 0,5', () => {
    expect(pickDirection(() => 0.5)).toBe('pt-fr')
    expect(pickDirection(() => 0.999)).toBe('pt-fr')
  })
})

describe('buildDailySession', () => {
  it('limita a 20 revisões vencidas e 10 cartões novos', () => {
    const due = Array.from({ length: 25 }, (_, index) =>
      word(`fr:devido${index}:NOUN`, 'NOUN', `devido ${index}`),
    )
    const fresh = Array.from({ length: 15 }, (_, index) =>
      word(`fr:novo${index}:NOUN`, 'NOUN', `novo ${index}`),
    )
    const progressById = progressMap(
      due.map((item) => progress(item.id, { nextReview: '2026-12-01' })),
    )

    const session = buildDailySession([...due, ...fresh], progressById, TODAY)

    expect(session).toHaveLength(30)
    expect(idsOf(session)).toEqual([
      ...due.slice(0, 20).map((item) => item.id),
      ...fresh.slice(0, 10).map((item) => item.id),
    ])
  })

  it('ordena as revisões vencidas da mais antiga para a mais recente', () => {
    const vocabulary = [
      word('fr:recente:NOUN', 'NOUN', 'recente'),
      word('fr:antiga:NOUN', 'NOUN', 'antiga'),
      word('fr:media:NOUN', 'NOUN', 'media'),
    ]
    const progressById = progressMap([
      progress('fr:recente:NOUN', { nextReview: '2026-12-10' }),
      progress('fr:antiga:NOUN', { nextReview: '2026-12-01' }),
      progress('fr:media:NOUN', { nextReview: '2026-12-05' }),
    ])

    const session = buildDailySession(vocabulary, progressById, TODAY)

    expect(idsOf(session)).toEqual(['fr:antiga:NOUN', 'fr:media:NOUN', 'fr:recente:NOUN'])
  })

  it('exclui revisões futuras', () => {
    const vocabulary = [
      word('fr:hoje:NOUN', 'NOUN', 'hoje'),
      word('fr:amanha:NOUN', 'NOUN', 'amanhã'),
    ]
    const progressById = progressMap([
      progress('fr:hoje:NOUN', { nextReview: TODAY }),
      progress('fr:amanha:NOUN', { nextReview: '2026-12-14' }),
    ])

    expect(idsOf(buildDailySession(vocabulary, progressById, TODAY))).toEqual([
      'fr:hoje:NOUN',
    ])
  })

  it('desconta os cartões novos já introduzidos hoje', () => {
    const vocabulary = Array.from({ length: 15 }, (_, index) =>
      word(`fr:novo${index}:NOUN`, 'NOUN', `novo ${index}`),
    )
    const introducedToday = vocabulary.slice(0, 3).map((item) =>
      progress(item.id, { nextReview: '2026-12-20', introducedOn: TODAY }),
    )

    const session = buildDailySession(vocabulary, progressMap(introducedToday), TODAY)

    expect(session).toHaveLength(7)
  })

  it('não desconta cartões introduzidos em dias anteriores', () => {
    const vocabulary = Array.from({ length: 15 }, (_, index) =>
      word(`fr:novo${index}:NOUN`, 'NOUN', `novo ${index}`),
    )
    const introducedYesterday = vocabulary.slice(0, 3).map((item) =>
      progress(item.id, { nextReview: '2026-12-20', introducedOn: '2026-12-12' }),
    )

    const session = buildDailySession(vocabulary, progressMap(introducedYesterday), TODAY)

    expect(session).toHaveLength(10)
  })

  it('respeita limites personalizados', () => {
    const vocabulary = Array.from({ length: 10 }, (_, index) =>
      word(`fr:palavra${index}:NOUN`, 'NOUN', `palavra ${index}`),
    )
    const due = progressMap(
      vocabulary.slice(0, 5).map((item) => progress(item.id, { nextReview: '2026-12-01' })),
    )

    const session = buildDailySession(vocabulary, due, TODAY, { reviews: 2, newCards: 1 })

    expect(session).toHaveLength(3)
  })

  it('ignora progresso de palavras fora do vocabulário', () => {
    const vocabulary = [word('fr:chat:NOUN', 'NOUN', 'gato')]

    const session = buildDailySession(
      vocabulary,
      progressMap([
        progress('fr:chat:NOUN', { nextReview: '2026-12-14' }),
        progress('fr:fantasma:NOUN'),
      ]),
      TODAY,
    )

    expect(session).toHaveLength(0)
  })

  it('aplica a direção sorteada a cada cartão', () => {
    const vocabulary = Array.from({ length: 4 }, (_, index) =>
      word(`fr:palavra${index}:NOUN`, 'NOUN', `palavra ${index}`),
    )

    const fromFrench = buildDailySession(vocabulary, new Map(), TODAY, undefined, () => 0)
    const fromPortuguese = buildDailySession(
      vocabulary,
      new Map(),
      TODAY,
      undefined,
      () => 0.9,
    )

    expect(fromFrench.every((card) => card.direction === 'fr-pt')).toBe(true)
    expect(fromPortuguese.every((card) => card.direction === 'pt-fr')).toBe(true)
  })
})

describe('buildFreeSession', () => {
  it('escolhe 20 palavras diferentes sem repetir', () => {
    const vocabulary = Array.from({ length: 25 }, (_, index) =>
      word(`fr:palavra${index}:NOUN`, 'NOUN', `palavra ${index}`),
    )

    const session = buildFreeSession(vocabulary)

    expect(session).toHaveLength(20)
    expect(new Set(idsOf(session)).size).toBe(20)
    expect(idsOf(session).every((id) => vocabulary.some((item) => item.id === id))).toBe(true)
  })

  it('usa todas as palavras quando há menos de 20', () => {
    const vocabulary = Array.from({ length: 5 }, (_, index) =>
      word(`fr:palavra${index}:NOUN`, 'NOUN', `palavra ${index}`),
    )

    const session = buildFreeSession(vocabulary)

    expect(idsOf(session).sort()).toEqual(vocabulary.map((item) => item.id).sort())
  })

  it('também sorteia a direção', () => {
    const vocabulary = [word('fr:chat:NOUN', 'NOUN', 'gato')]

    expect(buildFreeSession(vocabulary, 20, () => 0)[0].direction).toBe('fr-pt')
    expect(buildFreeSession(vocabulary, 20, () => 0.8)[0].direction).toBe('pt-fr')
  })
})

describe('buildSelectionSession', () => {
  it('inclui todas as palavras selecionadas, sem repetir', () => {
    const vocabulary = [
      word('fr:chat:NOUN', 'NOUN', 'gato'),
      word('fr:chien:NOUN', 'NOUN', 'cachorro'),
      word('fr:maison:NOUN', 'NOUN', 'casa'),
    ]

    const session = buildSelectionSession(vocabulary, () => 0)

    expect(idsOf(session).sort()).toEqual(vocabulary.map((item) => item.id).sort())
    expect(session.every((card) => card.direction === 'fr-pt')).toBe(true)
  })
})

describe('buildQuizQuestion', () => {
  const nouns = [
    word('fr:chat:NOUN', 'NOUN', 'gato', 'chat'),
    word('fr:chien:NOUN', 'NOUN', 'cachorro', 'chien'),
    word('fr:maison:NOUN', 'NOUN', 'casa', 'maison'),
    word('fr:livre:NOUN', 'NOUN', 'livro', 'livre'),
    word('fr:table:NOUN', 'NOUN', 'mesa', 'table'),
  ]
  const verb = word('fr:parler:VERB', 'VERB', 'falar', 'parler')
  const vocabulary = [...nouns, verb]

  it('oferece quatro opções da mesma classe gramatical em francês→português', () => {
    const question = buildQuizQuestion(nouns[0], vocabulary, 'fr-pt')

    expect(question).not.toBeNull()
    expect(question!.options).toHaveLength(4)
    expect(new Set(question!.options).size).toBe(4)
    expect(question!.options).toContain('gato')
    expect(question!.options).not.toContain('falar')
    expect(question!.correctIndex).toBe(question!.options.indexOf('gato'))
  })

  it('usa os lemas em português→francês', () => {
    const question = buildQuizQuestion(nouns[0], vocabulary, 'pt-fr')

    expect(question!.options).toContain('chat')
    expect(question!.options).not.toContain('parler')
    expect(question!.correctIndex).toBe(question!.options.indexOf('chat'))
  })

  it('não repete alternativas com a mesma tradução', () => {
    const duplicated = [
      word('fr:chat:NOUN', 'NOUN', 'gato', 'chat'),
      word('fr:maison:NOUN', 'NOUN', 'casa', 'maison'),
      word('fr:table:NOUN', 'NOUN', 'casa', 'table'),
      word('fr:livre:NOUN', 'NOUN', 'livro', 'livre'),
    ]

    const question = buildQuizQuestion(duplicated[0], duplicated, 'fr-pt')

    expect(question!.options).toHaveLength(3)
    expect(new Set(question!.options).size).toBe(3)
    expect(question!.options).toContain('gato')
  })

  it('mantém a resposta correta em qualquer ordem sorteada', () => {
    for (const value of [0, 0.3, 0.7, 0.999]) {
      const question = buildQuizQuestion(nouns[0], vocabulary, 'fr-pt', () => value)

      expect(question!.options[question!.correctIndex]).toBe('gato')
    }
  })

  it('funciona com uma única alternativa da mesma classe', () => {
    const question = buildQuizQuestion(nouns[0], [nouns[0], nouns[1]], 'fr-pt')

    expect(question!.options).toHaveLength(2)
    expect(question!.options).toContain('gato')
    expect(question!.options).toContain('cachorro')
  })

  it('usa outra classe como alternativa quando não há da mesma classe', () => {
    const question = buildQuizQuestion(nouns[0], [nouns[0], verb], 'fr-pt')

    expect(question).not.toBeNull()
    expect(question!.options).toHaveLength(2)
    expect(question!.options).toContain('falar')
  })

  it('prefere alternativas do mesmo nível antes de outros níveis', () => {
    const a1 = word('fr:chat:NOUN', 'NOUN', 'gato', 'chat', { level: 'A1' })
    const otherLevel = word('fr:chien:NOUN', 'NOUN', 'cachorro', 'chien', { level: 'B2' })
    const sameLevel = [
      word('fr:maison:NOUN', 'NOUN', 'casa', 'maison', { level: 'A1' }),
      word('fr:livre:NOUN', 'NOUN', 'livro', 'livre', { level: 'A1' }),
      word('fr:table:NOUN', 'NOUN', 'mesa', 'table', { level: 'A1' }),
    ]

    const question = buildQuizQuestion(a1, [a1, otherLevel, ...sameLevel], 'pt-fr')

    expect(question!.options).toEqual(expect.arrayContaining(['maison', 'livre', 'table']))
    expect(question!.options).not.toContain('chien')
  })
})
