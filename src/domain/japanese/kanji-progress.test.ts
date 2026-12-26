import { describe, expect, it } from 'vitest'
import {
  collectedKanji,
  emptyKanjiProgress,
  kanjiProgressStatus,
  markKanjiList,
  markKanjiStatus,
  parseKanjiProgress,
} from './kanji-progress'

describe('progresso de kanji', () => {
  it('marca novo, aprendendo e dominado', () => {
    let state = emptyKanjiProgress()
    expect(kanjiProgressStatus(state, '日')).toBe('new')
    state = markKanjiStatus(state, '日', 'learning')
    expect(kanjiProgressStatus(state, '日')).toBe('learning')
    state = markKanjiStatus(state, '日', 'mastered')
    expect(kanjiProgressStatus(state, '日')).toBe('mastered')
    expect(markKanjiStatus(state, '日', 'learning')).toBe(state)
  })

  it('marca listas e conta coletados', () => {
    const state = markKanjiList(emptyKanjiProgress(), ['日', '月'], 'learning')
    expect(collectedKanji(state, ['日', '月', '火'])).toEqual(['日', '月'])
  })

  it('sanitiza dados salvos', () => {
    const state = parseKanjiProgress({
      items: { 日: 'mastered', 月: 'invalido', 火: 1 },
    })
    expect(state.items).toEqual({ 日: 'mastered' })
    expect(parseKanjiProgress(null)).toEqual(emptyKanjiProgress())
  })
})
