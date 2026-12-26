import { describe, expect, it } from 'vitest'
import {
  completeTrailLesson,
  emptyTrailState,
  isTrailPhaseComplete,
  parseTrailState,
  recordTrailQuizScore,
  skipTrailPhase,
  trailPhasePercent,
  trailPhaseStatus,
  TRAIL_PASS_PERCENT,
  TRAIL_PHASE_LESSONS,
} from './trail'

describe('trail rules', () => {
  it('starts with only hiragana available', () => {
    const state = emptyTrailState()
    expect(trailPhaseStatus(state, 'hiragana')).toBe('available')
    expect(trailPhaseStatus(state, 'katakana')).toBe('locked')
    expect(trailPhaseStatus(state, 'review')).toBe('locked')
  })

  it('unlocks the next phase only after lessons and minimum score', () => {
    let state = emptyTrailState()
    for (let index = 0; index < TRAIL_PHASE_LESSONS.hiragana; index += 1) {
      state = completeTrailLesson(state, 'hiragana', `hiragana-${index}`)
    }
    expect(trailPhaseStatus(state, 'hiragana')).toBe('in-progress')
    expect(trailPhaseStatus(state, 'katakana')).toBe('locked')

    state = recordTrailQuizScore(state, 'hiragana', TRAIL_PASS_PERCENT - 1)
    expect(isTrailPhaseComplete(state, 'hiragana')).toBe(false)
    expect(trailPhaseStatus(state, 'katakana')).toBe('locked')

    state = recordTrailQuizScore(state, 'hiragana', TRAIL_PASS_PERCENT)
    expect(isTrailPhaseComplete(state, 'hiragana')).toBe(true)
    expect(trailPhaseStatus(state, 'katakana')).toBe('available')
    expect(trailPhasePercent(state, 'hiragana')).toBe(100)
  })

  it('allows skipping a phase and unlocks the next', () => {
    const state = skipTrailPhase(emptyTrailState(), 'hiragana')
    expect(trailPhaseStatus(state, 'hiragana')).toBe('completed')
    expect(trailPhaseStatus(state, 'katakana')).toBe('available')
    expect(trailPhasePercent(state, 'hiragana')).toBe(100)
  })

  it('does not unlock phases from writing progress (no writing input exists)', () => {
    const state = parseTrailState({ phases: { hiragana: { completedLessons: [], bestQuizScore: 100 } } })
    expect(trailPhaseStatus(state, 'hiragana')).toBe('in-progress')
    expect(trailPhaseStatus(state, 'katakana')).toBe('locked')
  })

  it('sanitizes stored trail data', () => {
    const state = parseTrailState({
      phases: { hiragana: { completedLessons: ['a', 'a', 2], bestQuizScore: 130, skipped: 'yes' } },
    })
    expect(state.phases.hiragana.completedLessons).toEqual(['a'])
    expect(state.phases.hiragana.bestQuizScore).toBe(100)
    expect(state.phases.hiragana.skipped).toBe(false)
    expect(parseTrailState(null)).toEqual(emptyTrailState())
  })
})
