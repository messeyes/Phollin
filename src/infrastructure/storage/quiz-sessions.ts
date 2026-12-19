import type { QuizSessionRecord } from '../../domain/quiz'
import type { Language } from '../../domain/vocabulary'
import { db } from './db'

export async function saveQuizSession(
  record: Omit<QuizSessionRecord, 'id'>,
): Promise<number> {
  return db.quizSessions.add(record)
}

export async function loadQuizSessions(language?: Language): Promise<QuizSessionRecord[]> {
  const rows = language
    ? await db.quizSessions.where('language').equals(language).toArray()
    : await db.quizSessions.toArray()
  return rows.sort(
    (left, right) => left.at.localeCompare(right.at) || (left.id ?? 0) - (right.id ?? 0),
  )
}
