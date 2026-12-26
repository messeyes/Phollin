import { describe, expect, it } from 'vitest'
import { addDays, toLocalDate } from '../dates'
import type { ReviewEvent } from '../review'
import {
  addXp,
  emptyXpState,
  levelForXp,
  parseXpState,
  streakForLanguage,
  XP_PER_LEVEL,
  XP_VALUES,
} from './gamification'

function event(local: Date, language: ReviewEvent['language'] = 'ja'): ReviewEvent {
  return {
    wordId: 'ja:kana:hiragana:a',
    rating: 'good',
    language,
    at: local.toISOString(),
  }
}

describe('gamification', () => {
  it('calculates xp and level from named constants', () => {
    expect(XP_VALUES.correct).toBeGreaterThan(0)
    expect(levelForXp(0)).toEqual({ level: 1, current: 0, needed: XP_PER_LEVEL, percent: 0 })
    expect(levelForXp(XP_PER_LEVEL + 35)).toEqual({
      level: 2,
      current: 35,
      needed: XP_PER_LEVEL,
      percent: 35,
    })
    expect(addXp(emptyXpState(), 12).xp).toBe(12)
    expect(parseXpState({ xp: -5 }).xp).toBe(0)
    expect(parseXpState(null).xp).toBe(0)
  })

  it('calculates streak from the same review events using local dates', () => {
    const today = '2026-03-10'
    const events = [
      event(new Date(2026, 2, 8, 23, 50)),
      event(new Date(2026, 2, 9, 0, 10)),
      event(new Date(2026, 2, 10, 8, 0)),
    ]
    expect(streakForLanguage(events, today)).toBe(3)
    expect(streakForLanguage(events, addDays(today, 1))).toBe(3)
    expect(streakForLanguage(events, addDays(today, 2))).toBe(0)
    expect(toLocalDate(new Date(2026, 2, 9, 0, 10))).toBe('2026-03-09')
  })

  it('ignores other languages and breaks after a missed day', () => {
    const events = [
      event(new Date(2026, 2, 10, 9, 0)),
      event(new Date(2026, 2, 8, 9, 0)),
      event(new Date(2026, 2, 7, 9, 0), 'fr'),
    ]
    expect(streakForLanguage(events, '2026-03-10')).toBe(1)
  })
})
