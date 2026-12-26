import { describe, expect, it } from 'vitest'
import {
  emptyWritingProgress,
  parseWritingProgress,
  practicedCharacters,
  recordWritingAttempt,
  recordWritingCharacter,
  recordWritingStroke,
  writtenCorrectly,
} from './writing-progress'

describe('progresso de escrita', () => {
  it('registra tentativas, tracos corretos, caracteres e data', () => {
    let state = emptyWritingProgress()
    state = recordWritingAttempt(state, 'あ', '2026-12-26')
    state = recordWritingStroke(state, 'あ', '2026-12-26')
    state = recordWritingStroke(state, 'あ', '2026-12-26')
    state = recordWritingCharacter(state, 'あ', '2026-12-26')
    expect(state.characters['あ']).toEqual({
      attempts: 4,
      correctStrokes: 2,
      correctCharacters: 1,
      lastPractice: '2026-12-26',
    })
    expect(state.lastPractice).toBe('2026-12-26')
    expect(writtenCorrectly(state, 'あ')).toBe(1)
    expect(writtenCorrectly(state, 'い')).toBe(0)
    expect(practicedCharacters(state)).toEqual(['あ'])
  })

  it('sanitiza dados salvos', () => {
    const state = parseWritingProgress({
      lastPractice: 5,
      characters: {
        あ: { attempts: 2.9, correctStrokes: -3, correctCharacters: 'x', lastPractice: 1 },
        い: 'invalido',
      },
    })
    expect(state.characters['あ']).toEqual({
      attempts: 2,
      correctStrokes: 0,
      correctCharacters: 0,
      lastPractice: null,
    })
    expect(state.characters['い']).toBeUndefined()
    expect(parseWritingProgress(null)).toEqual(emptyWritingProgress())
  })
})
