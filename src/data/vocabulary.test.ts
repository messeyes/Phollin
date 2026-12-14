import { describe, expect, it } from 'vitest'
import { LEVELS, PARTS_OF_SPEECH, REGISTERS } from '../domain/vocabulary'
import { VOCABULARY } from './vocabulary'

const THEMES = [
  'saudações',
  'verbos essenciais',
  'números',
  'expressões cotidianas',
]

describe('vocabulário inicial', () => {
  it('tem 50 palavras', () => {
    expect(VOCABULARY).toHaveLength(50)
  })

  it('usa ids únicos que começam com fr:', () => {
    const ids = VOCABULARY.map((item) => item.id)

    expect(new Set(ids).size).toBe(ids.length)
    for (const item of VOCABULARY) {
      expect(item.id.startsWith('fr:')).toBe(true)
    }
  })

  it('é todo de nível A1, em francês e marcado como rascunho da IA', () => {
    for (const item of VOCABULARY) {
      expect(item.language).toBe('fr')
      expect(item.level).toBe('A1')
      expect(item.source).toBe('rascunho-ia')
      expect(LEVELS).toContain(item.level)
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

  it('não dá artigo nem gênero, pois não há substantivos', () => {
    expect(VOCABULARY.some((item) => item.partOfSpeech === 'NOUN')).toBe(false)
    for (const item of VOCABULARY) {
      expect(item.article).toBeUndefined()
      expect(item.gender).toBeUndefined()
    }
  })
})
