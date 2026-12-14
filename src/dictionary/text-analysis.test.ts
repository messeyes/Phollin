import { describe, expect, it } from 'vitest'
import type { PartOfSpeech, VocabularyItem } from '../domain/vocabulary'
import { analyzeFrenchText } from './text-analysis'

function word(
  id: string,
  lemma: string,
  translation: string,
  partOfSpeech: PartOfSpeech = 'NOUN',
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

describe('analyzeFrenchText', () => {
  it('separa palavras desconhecidas, sem repetir e em ordem', () => {
    const analysis = analyzeFrenchText('La maison est grande. Ma maison !', [
      word('fr:maison:NOUN', 'maison', 'casa'),
    ])

    expect(analysis.known).toEqual(['maison'])
    expect(analysis.unknown).toEqual(['grande'])
    expect(analysis.ignoredCount).toBe(3)
  })

  it('trata elisões com apóstrofo reto e tipográfico', () => {
    const analysis = analyzeFrenchText("l'école, j’aime, d'abord et qu'il", [
      word('fr:école:NOUN', 'école', 'escola'),
    ])

    expect(analysis.known).toEqual(['école'])
    expect(analysis.unknown).toEqual(['aime', 'abord'])
  })

  it('reconhece sem diferenciar acentos nem maiúsculas', () => {
    const analysis = analyzeFrenchText('ECOLE, école, Ecole', [
      word('fr:école:NOUN', 'école', 'escola'),
    ])

    expect(analysis.known).toEqual(['école'])
    expect(analysis.unknown).toEqual([])
  })

  it('ignora palavras comuns que não estão na base', () => {
    const analysis = analyzeFrenchText('Le la les de des et je tu il nous vous', [
      word('fr:maison:NOUN', 'maison', 'casa'),
    ])

    expect(analysis.known).toEqual([])
    expect(analysis.unknown).toEqual([])
    expect(analysis.ignoredCount).toBe(11)
  })

  it('reconhece palavras pessoais', () => {
    const analysis = analyzeFrenchText('Le mélange est prêt', [
      word('fr:mélange:OTHER', 'mélange', 'mistura', 'OTHER', {
        level: 'PERSONAL',
        theme: 'personalizado',
      }),
    ])

    expect(analysis.known).toEqual(['mélange'])
    expect(analysis.unknown).toEqual(['prêt'])
  })

  it('separa palavras com hífen e mantém apóstrofo sem elisão', () => {
    const analysis = analyzeFrenchText("peut-être aujourd'hui", [
      word('fr:être:VERB', 'être', 'ser', 'VERB'),
    ])

    expect(analysis.known).toEqual(['être'])
    expect(analysis.unknown).toEqual(['peut', "aujourd'hui"])
  })

  it('junta desconhecidas equivalentes sem acento', () => {
    const analysis = analyzeFrenchText('garcon garçon GARÇON', [])

    expect(analysis.unknown).toEqual(['garcon'])
  })

  it('mantém o acento da primeira ocorrência desconhecida', () => {
    const analysis = analyzeFrenchText('garçon garcon', [])

    expect(analysis.unknown).toEqual(['garçon'])
  })

  it('lida com texto vazio e sem letras', () => {
    expect(analyzeFrenchText('', [])).toEqual({ known: [], unknown: [], ignoredCount: 0 })
    expect(analyzeFrenchText('123 ... !', [])).toEqual({
      known: [],
      unknown: [],
      ignoredCount: 0,
    })
  })
})
