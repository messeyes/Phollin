import { describe, expect, it } from 'vitest'
import type { PartOfSpeech, VocabularyItem } from '../domain/vocabulary'
import {
  buildQuizQuestion,
  buildSelectionSession,
  frenchText,
  pickDirection,
} from './session'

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
    expect(pickDirection(() => 0)).toBe('target-translation')
    expect(pickDirection(() => 0.499)).toBe('target-translation')
  })

  it('sorteia português→francês a partir de 0,5', () => {
    expect(pickDirection(() => 0.5)).toBe('translation-target')
    expect(pickDirection(() => 0.999)).toBe('translation-target')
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
    expect(session.every((card) => card.direction === 'target-translation')).toBe(true)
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
    const question = buildQuizQuestion(nouns[0], vocabulary, 'target-translation')

    expect(question).not.toBeNull()
    expect(question!.options).toHaveLength(4)
    expect(new Set(question!.options).size).toBe(4)
    expect(question!.options).toContain('gato')
    expect(question!.options).not.toContain('falar')
    expect(question!.correctIndex).toBe(question!.options.indexOf('gato'))
  })

  it('usa os lemas em português→francês', () => {
    const question = buildQuizQuestion(nouns[0], vocabulary, 'translation-target')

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

    const question = buildQuizQuestion(duplicated[0], duplicated, 'target-translation')

    expect(question!.options).toHaveLength(3)
    expect(new Set(question!.options).size).toBe(3)
    expect(question!.options).toContain('gato')
  })

  it('mantém a resposta correta em qualquer ordem sorteada', () => {
    for (const value of [0, 0.3, 0.7, 0.999]) {
      const question = buildQuizQuestion(nouns[0], vocabulary, 'target-translation', () => value)

      expect(question!.options[question!.correctIndex]).toBe('gato')
    }
  })

  it('funciona com uma única alternativa da mesma classe', () => {
    const question = buildQuizQuestion(nouns[0], [nouns[0], nouns[1]], 'target-translation')

    expect(question!.options).toHaveLength(2)
    expect(question!.options).toContain('gato')
    expect(question!.options).toContain('cachorro')
  })

  it('usa outra classe como alternativa quando não há da mesma classe', () => {
    const question = buildQuizQuestion(nouns[0], [nouns[0], verb], 'target-translation')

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

    const question = buildQuizQuestion(a1, [a1, otherLevel, ...sameLevel], 'translation-target')

    expect(question!.options).toEqual(expect.arrayContaining(['maison', 'livre', 'table']))
    expect(question!.options).not.toContain('chien')
  })
})
