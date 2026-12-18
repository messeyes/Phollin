import type { Language, LanguageLevel } from './vocabulary'

export type QuizSessionMode = 'quiz' | 'free'
export type QuizSessionLevel = LanguageLevel | 'ALL'

export interface QuizSessionRecord {
  id?: number
  at: string
  language: Language
  level: QuizSessionLevel
  mode: QuizSessionMode
  correct: number
  wrong: number
}
