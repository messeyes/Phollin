import { describe, expect, it } from 'vitest'
import type { VocabularyItem } from '../../domain/vocabulary'
import { createCustomWord, mergeVocabulary } from './custom-vocabulary'

function word(id: string, translation: string): VocabularyItem {
  return {
    id,
    language: 'fr',
    lemma: id,
    partOfSpeech: 'NOUN',
    translations: [translation],
    register: 'neutral',
    level: 'A1',
    theme: 'teste',
    source: 'teste',
  }
}

describe('createCustomWord', () => {
  it('cria palavra pessoal com classe, nível, tema e fonte próprios', () => {
    expect(createCustomWord('  Mélange ', '  mistura  ')).toEqual({
      id: 'fr:mélange:OTHER',
      language: 'fr',
      lemma: 'mélange',
      partOfSpeech: 'OTHER',
      translations: ['mistura'],
      register: 'neutral',
      level: 'PERSONAL',
      theme: 'personalizado',
      source: 'meu-texto',
    })
  })

  it('preserva apóstrofo no lema e no id', () => {
    expect(createCustomWord("aujourd'hui", 'hoje').id).toBe("fr:aujourd'hui:OTHER")
  })
})

describe('mergeVocabulary', () => {
  it('mantém a base e acrescenta as palavras pessoais', () => {
    const base = [word('fr:maison:NOUN', 'casa')]
    const custom = [createCustomWord('mélange', 'mistura')]

    expect(mergeVocabulary(base, custom)).toEqual([...base, ...custom])
  })

  it('não repete ids e deixa a palavra pessoal sobrescrever', () => {
    const base = [word('fr:teste:NOUN', 'base')]
    const custom = [{ ...word('fr:teste:NOUN', 'pessoal'), source: 'meu-texto' }]

    expect(mergeVocabulary(base, custom)).toEqual(custom)
  })

  it('devolve a base quando não há palavras pessoais', () => {
    const base = [word('fr:maison:NOUN', 'casa')]

    expect(mergeVocabulary(base, [])).toEqual(base)
  })
})
