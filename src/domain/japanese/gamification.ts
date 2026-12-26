import { currentStreak, reviewsByDay } from '../study-rhythm/calendar'
import type { LocalDate } from '../dates'
import type { ReviewEvent } from '../review'
import type { LanguageCode } from '../language/config'

export const XP_VALUES = {
  correct: 10,
  lessonComplete: 25,
  review: 5,
  strokeCorrect: 1,
  characterComplete: 10,
} as const

export type XpAction = keyof typeof XP_VALUES

export const XP_PER_LEVEL = 100

export interface XpState {
  version: 1
  xp: number
}

export function emptyXpState(): XpState {
  return { version: 1, xp: 0 }
}

export function parseXpState(value: unknown): XpState {
  if (!value || typeof value !== 'object') return emptyXpState()
  const xp = (value as { xp?: unknown }).xp
  if (typeof xp !== 'number' || !Number.isFinite(xp)) return emptyXpState()
  return { version: 1, xp: Math.max(0, Math.floor(xp)) }
}

export function addXp(state: XpState, amount: number): XpState {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0
  return { ...state, xp: state.xp + safe }
}

export function xpForAction(action: XpAction): number {
  return XP_VALUES[action]
}

export interface XpLevel {
  level: number
  current: number
  needed: number
  percent: number
}

export function levelForXp(xp: number): XpLevel {
  const safe = Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0
  const level = Math.floor(safe / XP_PER_LEVEL) + 1
  const current = safe % XP_PER_LEVEL
  return {
    level,
    current,
    needed: XP_PER_LEVEL,
    percent: Math.round((current / XP_PER_LEVEL) * 100),
  }
}

export function streakForLanguage(
  events: readonly ReviewEvent[],
  today: LocalDate,
  language: LanguageCode = 'ja',
): number {
  const filtered = events.filter(
    (event) => (event.language ?? 'fr') === language,
  )
  return currentStreak(reviewsByDay(filtered), today)
}
