import { describe, expect, it } from 'vitest'
import { LEVELS, PARTS_OF_SPEECH } from '../domain/vocabulary'
import { VOCABULARY } from './vocabulary'

describe('vocabulário inicial', () => {
  it('tem 50 palavras', () => {
    expect(VOCABULARY).toHaveLength(50)
  })

  it('usa ids únicos no formato fr:lema:classe', () => {
    const ids = VOCABULARY.map((item) => item.id)

    expect(new Set(ids).size).toBe(ids.length)
    for (const item of VOCABULARY) {
      expect(item.id).toBe(`fr:${item.lemma}:${item.partOfSpeech}`)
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

  it('preenche lema, tradução e tema', () => {
    for (const item of VOCABULARY) {
      expect(item.lemma.trim()).not.toBe('')
      expect(item.translation.trim()).not.toBe('')
      expect(item.theme.trim()).not.toBe('')
    }
  })

  it('dá artigo e gênero a todos os substantivos', () => {
    const nouns = VOCABULARY.filter((item) => item.partOfSpeech === 'NOUN')

    expect(nouns).not.toHaveLength(0)
    for (const noun of nouns) {
      expect(noun.article?.trim()).not.toBe('')
      expect(noun.gender).toMatch(/^(masculine|feminine)$/)
    }
  })

  it('não dá artigo nem gênero às outras classes', () => {
    for (const item of VOCABULARY.filter((entry) => entry.partOfSpeech !== 'NOUN')) {
      expect(item.article).toBeUndefined()
      expect(item.gender).toBeUndefined()
    }
  })

  it('tem ao menos duas palavras por classe, para o quiz ter alternativas', () => {
    const counts = new Map<string, number>()
    for (const item of VOCABULARY) {
      counts.set(item.partOfSpeech, (counts.get(item.partOfSpeech) ?? 0) + 1)
    }

    for (const [partOfSpeech, count] of counts) {
      expect(count, partOfSpeech).toBeGreaterThanOrEqual(2)
    }
  })
})
