import { describe, expect, it } from 'vitest'
import type { ReviewProgress } from '../review'
import {
  JAPANESE_REVIEW_BUTTONS,
  buildDueReviewQueue,
  dueReviewProgress,
  ratingForJapaneseReviewButton,
} from './review'

function entry(
  id: string,
  nextReview?: string,
): ReviewProgress {
  return { id, ease: 2.5, interval: 1, repetitions: 1, nextReview }
}

describe('revisao inteligente', () => {
  it('mapeia os 4 botoes para o agendamento existente', () => {
    expect(JAPANESE_REVIEW_BUTTONS).toEqual(['easy', 'good', 'hard', 'again'])
    expect(ratingForJapaneseReviewButton('easy')).toBe('easy')
    expect(ratingForJapaneseReviewButton('good')).toBe('good')
    expect(ratingForJapaneseReviewButton('hard')).toBe('hard')
    expect(ratingForJapaneseReviewButton('again')).toBe('again')
  })

  it('monta fila mista apenas com itens vencidos e ordena por vencimento', () => {
    const progress = new Map<string, ReviewProgress>([
      ['kana:hiragana:あ', entry('kana:hiragana:あ', '2026-12-26')],
      ['kanji:日', entry('kanji:日', '2026-12-25')],
      ['ja:学校:NOUN', entry('ja:学校:NOUN', '2026-12-26')],
      ['ja:水:NOUN', entry('ja:水:NOUN', '2026-12-27')],
      ['fr:a:NOUN', entry('fr:a:NOUN', '2026-12-24')],
      ['kana:katakana:ア', entry('kana:katakana:ア')],
    ])
    const items = [
      { id: 'kana:hiragana:あ', kind: 'kana' },
      { id: 'kanji:日', kind: 'kanji' },
      { id: 'ja:学校:NOUN', kind: 'vocabulary' },
      { id: 'ja:水:NOUN', kind: 'vocabulary' },
      { id: 'fr:a:NOUN', kind: 'vocabulary' },
      { id: 'kana:katakana:ア', kind: 'kana' },
    ]
    const due = dueReviewProgress(progress, '2026-12-26')
    expect(due.map((item) => item.id)).toEqual([
      'fr:a:NOUN',
      'kanji:日',
      'ja:学校:NOUN',
      'kana:hiragana:あ',
    ])
    const queue = buildDueReviewQueue(items, progress, '2026-12-26')
    expect(queue.map((item) => item.kind)).toEqual([
      'vocabulary',
      'kanji',
      'vocabulary',
      'kana',
    ])
    expect(queue.some((item) => item.id === 'ja:水:NOUN')).toBe(false)
    expect(queue.some((item) => item.id === 'kana:katakana:ア')).toBe(false)
  })
})
