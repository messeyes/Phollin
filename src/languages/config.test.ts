import { describe, expect, it } from 'vitest'
import {
  LANGUAGES,
  LANGUAGE_LIST,
  isLanguageCode,
  languageKey,
  languageLabel,
} from './config'

describe('configuração de idiomas', () => {
  it('expõe francês, inglês e japonês com níveis próprios', () => {
    expect(LANGUAGE_LIST.map((config) => config.id)).toEqual(['fr', 'en', 'ja'])
    expect(LANGUAGES.fr.levels).toEqual(['A1', 'A2', 'B1', 'B2', 'C1', 'C2'])
    expect(LANGUAGES.en.translationLanguages).toEqual(['pt', 'en'])
    expect(LANGUAGES.ja.levels).toEqual(['N5', 'N4', 'N3', 'N2', 'N1'])
    expect(LANGUAGES.ja.levelNote).toBeTruthy()
    expect(LANGUAGES.fr.translationLanguages).toEqual(['pt'])
  })

  it('usa BCP-47 e chaves prefixadas por idioma', () => {
    expect(LANGUAGES.fr.bcp47).toBe('fr-FR')
    expect(LANGUAGES.en.bcp47).toBe('en-US')
    expect(LANGUAGES.ja.bcp47).toBe('ja-JP')
    expect(languageKey('fr', 'seenWords:flashcards:ALL')).toBe(
      'phollin:fr:seenWords:flashcards:ALL',
    )
  })

  it('valida códigos e monta o rótulo do seletor', () => {
    expect(isLanguageCode('fr')).toBe(true)
    expect(isLanguageCode('de')).toBe(false)
    expect(languageLabel(LANGUAGES.ja)).toBe('JA · 日本語')
  })
})
