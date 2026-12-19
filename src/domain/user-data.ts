import type { Deck } from './deck'
import type { ListeningResource } from './listening'
import type { QuizSessionRecord } from './quiz'
import type { ReviewEvent, ReviewProgress } from './review'
import type { SlangEntry } from './slang'
import type { StudyDay } from './study-plan/planner'
import type { VocabularyItem } from './vocabulary'

export interface SettingRow {
  key: string
  value: unknown
}

export interface UserData {
  progress: ReviewProgress[]
  customWords: VocabularyItem[]
  favorites: string[]
  settings: SettingRow[]
  studyDays: StudyDay[]
  decks: Deck[]
  reviewEvents: ReviewEvent[]
  listeningResources: ListeningResource[]
  slangEntries: SlangEntry[]
  quizSessions: QuizSessionRecord[]
}

export type UserDataImportResult =
  | { ok: true; data: UserData }
  | { ok: false }
