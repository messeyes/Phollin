import { describe, expect, it } from 'vitest'
import { LEVELS, PARTS_OF_SPEECH, REGISTERS } from '../domain/vocabulary'
import { VOCABULARY } from './vocabulary'

const THEMES = [
  'saudações',
  'verbos essenciais',
  'números',
  'expressões cotidianas',
]

describe('vocabulário', () => {
  it('usa ids e lemas únicos que começam com fr:', () => {
    const ids = VOCABULARY.map((item) => item.id)
    const lemmas = VOCABULARY.map((item) => item.lemma.toLowerCase())

    expect(new Set(ids).size).toBe(ids.length)
    expect(new Set(lemmas).size).toBe(lemmas.length)
    for (const item of VOCABULARY) {
      expect(item.id.startsWith('fr:')).toBe(true)
    }
  })

  it('é todo de nível CEFR, em francês e marcado como rascunho da IA', () => {
    for (const item of VOCABULARY) {
      expect(item.language).toBe('fr')
      expect(LEVELS).toContain(item.level)
      expect(item.source).toBe('rascunho-ia')
      expect(PARTS_OF_SPEECH).toContain(item.partOfSpeech)
    }
  })

  it('preenche lema, traduções, tema e registro', () => {
    for (const item of VOCABULARY) {
      expect(item.lemma.trim()).not.toBe('')
      expect(item.translations.length).toBeGreaterThan(0)
      expect(item.translations.every((translation) => translation.trim() !== '')).toBe(
        true,
      )
      expect(item.theme.trim()).not.toBe('')
      expect(REGISTERS).toContain(item.register)
    }
  })

  it('preenche os quatro temas dos baralhos da plataforma', () => {
    for (const theme of THEMES) {
      expect(VOCABULARY.some((item) => item.theme === theme)).toBe(true)
    }
  })

  it('dá artigo e gênero a todo substantivo', () => {
    const nouns = VOCABULARY.filter((item) => item.partOfSpeech === 'NOUN')

    expect(nouns.length).toBeGreaterThan(0)
    for (const noun of nouns) {
      expect(noun.article?.trim()).not.toBe('')
      expect(['masculine', 'feminine']).toContain(noun.gender)
    }
  })
})
