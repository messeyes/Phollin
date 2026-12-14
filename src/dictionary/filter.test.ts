import { describe, expect, it } from 'vitest'
import type { VocabularyItem } from '../domain/vocabulary'
import { EMPTY_FILTERS, filterVocabulary } from './filter'

function word(
  id: string,
  lemma: string,
  translation: string,
  extra: Partial<VocabularyItem> = {},
): VocabularyItem {
  return {
    id,
    language: 'fr',
    lemma,
    partOfSpeech: 'NOUN',
    translations: [translation],
    register: 'neutral',
    level: 'A1',
    theme: 'casa',
    source: 'teste',
    ...extra,
  }
}

const école = word('fr:école:NOUN', 'école', 'escola', {
  article: "l'",
  level: 'A1',
  theme: 'escola',
})
const maison = word('fr:maison:NOUN', 'maison', 'casa', {
  article: 'la',
  level: 'A2',
  theme: 'casa',
})
const garçon = word('fr:garçon:NOUN', 'garçon', 'menino', {
  article: 'le',
  level: 'PERSONAL',
  theme: 'personalizado',
})
const VOCABULARY = [école, maison, garçon]

function idsOf(items: VocabularyItem[]): string[] {
  return items.map((item) => item.id)
}

describe('filterVocabulary', () => {
  it('devolve tudo com filtros vazios', () => {
    expect(idsOf(filterVocabulary(VOCABULARY, EMPTY_FILTERS, new Set()))).toEqual([
      'fr:école:NOUN',
      'fr:maison:NOUN',
      'fr:garçon:NOUN',
    ])
  })

  it('busca sem diferenciar acentos e maiúsculas', () => {
    expect(idsOf(filterVocabulary(VOCABULARY, { ...EMPTY_FILTERS, query: 'ECOLE' }, new Set()))).toEqual([
      'fr:école:NOUN',
    ])
    expect(idsOf(filterVocabulary(VOCABULARY, { ...EMPTY_FILTERS, query: 'garcon' }, new Set()))).toEqual([
      'fr:garçon:NOUN',
    ])
  })

  it('busca pela tradução', () => {
    expect(idsOf(filterVocabulary(VOCABULARY, { ...EMPTY_FILTERS, query: 'menino' }, new Set()))).toEqual([
      'fr:garçon:NOUN',
    ])
  })

  it('busca pelo artigo junto do lema', () => {
    expect(
      idsOf(filterVocabulary(VOCABULARY, { ...EMPTY_FILTERS, query: "l'ecole" }, new Set())),
    ).toEqual(['fr:école:NOUN'])
  })

  it('ignora espaços nas pontas da busca', () => {
    expect(
      idsOf(filterVocabulary(VOCABULARY, { ...EMPTY_FILTERS, query: '  maison  ' }, new Set())),
    ).toEqual(['fr:maison:NOUN'])
  })

  it('filtra por nível', () => {
    expect(
      idsOf(filterVocabulary(VOCABULARY, { ...EMPTY_FILTERS, level: 'A2' }, new Set())),
    ).toEqual(['fr:maison:NOUN'])
    expect(
      idsOf(filterVocabulary(VOCABULARY, { ...EMPTY_FILTERS, level: 'PERSONAL' }, new Set())),
    ).toEqual(['fr:garçon:NOUN'])
  })

  it('filtra por tema', () => {
    expect(
      idsOf(filterVocabulary(VOCABULARY, { ...EMPTY_FILTERS, theme: 'escola' }, new Set())),
    ).toEqual(['fr:école:NOUN'])
  })

  it('mostra só favoritos quando pedido', () => {
    expect(
      idsOf(
        filterVocabulary(
          VOCABULARY,
          { ...EMPTY_FILTERS, favoritesOnly: true },
          new Set(['fr:maison:NOUN']),
        ),
      ),
    ).toEqual(['fr:maison:NOUN'])
  })

  it('combina busca, nível, tema e favoritos', () => {
    const favorites = new Set(['fr:maison:NOUN', 'fr:garçon:NOUN'])

    expect(
      idsOf(
        filterVocabulary(
          VOCABULARY,
          { query: 'a', level: 'A2', theme: 'casa', favoritesOnly: true },
          favorites,
        ),
      ),
    ).toEqual(['fr:maison:NOUN'])
  })

  it('devolve vazio quando nada corresponde', () => {
    expect(
      filterVocabulary(VOCABULARY, { ...EMPTY_FILTERS, query: 'inexistente' }, new Set()),
    ).toEqual([])
  })
})
