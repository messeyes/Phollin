import { describe, expect, it } from 'vitest'
import { normalizeWiktionaryWord } from './wiktionary'

describe('normalização de palavras do dicionário', () => {
  it('remove acentos e caixa no francês', () => {
    expect(normalizeWiktionaryWord('Élève')).toBe('eleve')
  })

  it('normaliza kana, romaji e largura no japonês', () => {
    expect(normalizeWiktionaryWord('ガッコウ', 'ja')).toBe('がっこう')
    expect(normalizeWiktionaryWord('gakkou', 'ja')).toBe('がっこう')
    expect(normalizeWiktionaryWord('ＧＡＫＫＯＵ', 'ja')).toBe('がっこう')
    expect(normalizeWiktionaryWord('学校', 'ja')).toBe('学校')
  })
})
