import { describe, expect, it } from 'vitest'
import {
  KANA_LESSONS,
  KANA_TYPE_COUNTS,
  buildKanaQuestion,
  getKanaItems,
  getKanaLesson,
  getLessonItems,
  type KanaScript,
} from './kana'

describe('dados de kana', () => {
  it.each(['hiragana', 'katakana'] as KanaScript[])(
    '%s tem 46 basicos, 25 dakuten/handakuten e 33 combinacoes',
    (script) => {
      const items = getKanaItems(script)
      expect(items.filter((item) => item.type === 'basic')).toHaveLength(KANA_TYPE_COUNTS.basic)
      expect(items.filter((item) => item.type === 'dakuten')).toHaveLength(KANA_TYPE_COUNTS.dakuten)
      expect(items.filter((item) => item.type === 'combo')).toHaveLength(KANA_TYPE_COUNTS.combo)
      expect(items).toHaveLength(104)
    },
  )

  it('organiza as licoes em 20 grupos cobrindo todos os kana', () => {
    expect(KANA_LESSONS).toHaveLength(20)
    expect(new Set(KANA_LESSONS.map((lesson) => lesson.id)).size).toBe(20)
    for (const script of ['hiragana', 'katakana'] as KanaScript[]) {
      const covered = KANA_LESSONS.flatMap((lesson) => getLessonItems(script, lesson.id))
      expect(new Set(covered.map((item) => item.kana)).size).toBe(104)
      expect(getKanaLesson(script, 'a')?.type).toBe('basic')
      expect(getKanaLesson(script, 'nao-existe')).toBeUndefined()
    }
  })
})

describe('geracao de perguntas de kana', () => {
  it('gera 4 alternativas unicas com a resposta correta', () => {
    for (const script of ['hiragana', 'katakana'] as KanaScript[]) {
      for (const item of getKanaItems(script)) {
        for (const direction of ['kana-to-romaji', 'romaji-to-kana'] as const) {
          const question = buildKanaQuestion(item, script, direction)
          const answer = direction === 'kana-to-romaji' ? item.romaji : item.kana
          expect(question.options).toHaveLength(4)
          expect(new Set(question.options).size).toBe(4)
          expect(question.options[question.correctIndex]).toBe(answer)
        }
      }
    }
  })

  it('prioriza pares parecidos como シ/ツ, ソ/ン e ぬ/め', () => {
    const kataItems = getKanaItems('katakana')
    const shi = kataItems.find((item) => item.kana === 'シ')!
    const so = kataItems.find((item) => item.kana === 'ソ')!
    expect(buildKanaQuestion(shi, 'katakana', 'kana-to-romaji').options).toContain('tsu')
    expect(buildKanaQuestion(so, 'katakana', 'kana-to-romaji').options).toContain('n')

    const hiraItems = getKanaItems('hiragana')
    const nu = hiraItems.find((item) => item.kana === 'ぬ')!
    expect(buildKanaQuestion(nu, 'hiragana', 'kana-to-romaji').options).toContain('me')
  })

  it('usa distratores do mesmo grupo', () => {
    const items = getKanaItems('hiragana')
    const sa = items.find((item) => item.kana === 'さ')!
    const question = buildKanaQuestion(sa, 'hiragana', 'kana-to-romaji', () => 0.5)
    const groupRomaji = items
      .filter((item) => item.group === 's' && item.kana !== sa.kana)
      .map((item) => item.romaji)
    expect(question.options.filter((option) => groupRomaji.includes(option)).length).toBeGreaterThanOrEqual(2)
  })

  it('nao inclui homofonos ambiguos na pergunta de romaji para kana', () => {
    const items = getKanaItems('hiragana')
    const ji = items.find((item) => item.kana === 'じ')!
    const question = buildKanaQuestion(ji, 'hiragana', 'romaji-to-kana')
    expect(question.options).not.toContain('ぢ')
  })
})
