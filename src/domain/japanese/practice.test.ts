import { describe, expect, it } from 'vitest'
import {
  MIN_PRACTICE_SENTENCES,
  buildClozeQuestion,
  clozePrompt,
  getPracticeSentences,
  practiceLevelSummary,
} from './practice'
import type { VocabularyItem } from '../vocabulary'

function word(
  lemma: string,
  partOfSpeech: VocabularyItem['partOfSpeech'],
  level: VocabularyItem['level'] = 'N5',
): VocabularyItem {
  return {
    id: `ja:${lemma}`,
    language: 'ja',
    lemma,
    partOfSpeech,
    translations: [`t-${lemma}`],
    register: 'neutral',
    level,
    theme: 'test',
    source: 'test',
  }
}

describe('frases de pratica', () => {
  it('conta as frases reais e esconde niveis com menos de 5', () => {
    const summary = practiceLevelSummary('pt')
    expect(summary.map((item) => [item.level, item.count, item.available])).toEqual([
      ['N5', 653, true],
      ['N4', 174, true],
      ['N3', 32, true],
      ['N2', 26, true],
      ['N1', 2, false],
    ])
    const english = practiceLevelSummary('en')
    expect(english.find((item) => item.level === 'N5')?.count).toBe(612)
    expect(english.find((item) => item.level === 'N1')?.count).toBe(2)
    expect(MIN_PRACTICE_SENTENCES).toBe(5)
  })

  it('separa a frase ao redor da lacuna', () => {
    const sentence = getPracticeSentences('N5', 'pt').find((entry) => entry.blank === '水')
    expect(sentence).toBeDefined()
    const prompt = clozePrompt(sentence!)
    expect(`${prompt.before}${sentence!.blank}${prompt.after}`).toBe(sentence!.text)
    expect(prompt.before.length + prompt.after.length).toBe(
      sentence!.text.length - sentence!.blank.length,
    )
  })

  it('gera 4 alternativas sem duplicata e da mesma classe e nivel', () => {
    const sentence = getPracticeSentences('N5', 'pt').find((entry) => entry.pos === 'NOUN')!
    const pool = [
      word('学校', 'NOUN'),
      word('水', 'NOUN'),
      word('人', 'NOUN'),
      word('友達', 'NOUN'),
      word('食べる', 'VERB'),
      word('日本', 'NOUN', 'N4'),
    ]
    const question = buildClozeQuestion(sentence, pool, 'pt', () => 0.5)
    expect(question).not.toBeNull()
    expect(question!.options).toHaveLength(4)
    expect(new Set(question!.options).size).toBe(4)
    expect(question!.options[question!.correctIndex]).toBe(sentence.blank)
    expect(question!.translation).toBe(sentence.pt.text)
    expect(question!.options).not.toContain('食べる')
    expect(question!.options).not.toContain('日本')
    for (const option of question!.options) {
      const item = pool.find((entry) => entry.lemma === option)!
      expect(item.partOfSpeech).toBe(sentence.pos)
      expect(item.level).toBe(sentence.level)
    }
  })

  it('nao inventa pergunta quando faltam distratores', () => {
    const sentence = getPracticeSentences('N5', 'pt').find((entry) => entry.pos === 'NOUN')!
    const question = buildClozeQuestion(sentence, [word('学校', 'NOUN'), word('水', 'NOUN')], 'pt')
    expect(question).toBeNull()
  })

  it('exige traducao no idioma escolhido', () => {
    const sentence = getPracticeSentences('N5', 'pt')[0]
    const withoutEn = { ...sentence, en: undefined }
    const pool = [word('学校', 'NOUN'), word('水', 'NOUN'), word('人', 'NOUN'), word('友達', 'NOUN'), word('日本', 'NOUN')]
    expect(buildClozeQuestion(withoutEn, pool, 'en')).toBeNull()
  })
})
