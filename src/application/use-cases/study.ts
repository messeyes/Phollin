import type { LanguageCode } from '../../domain/language/config'
import type { LocalDate } from '../../domain/dates'
import type { QuizSessionLevel, QuizSessionMode } from '../../domain/quiz'
import { initialProgress, schedule, type ReviewProgress, type ReviewRating } from '../../domain/review'
import { selectFreshWords, type SeenContext } from '../../domain/study/selection'
import { computeQuizScore, type QuizAnswer } from '../../domain/study/quiz-score'
import type { TranslationLanguage, VocabularyItem } from '../../domain/vocabulary'
import type { AppPorts } from '../ports'

export interface StudySessionRequest {
  language: LanguageCode
  level: QuizSessionLevel
  translationLanguage: TranslationLanguage
  size: number
}

export interface RecordReviewRequest {
  progress: ReadonlyMap<string, ReviewProgress>
  itemId: string
  rating: ReviewRating
  today: LocalDate
  language: LanguageCode
  at: Date
}

export interface FinishQuizRequest {
  language: LanguageCode
  level: QuizSessionLevel
  mode: QuizSessionMode
  answers: readonly QuizAnswer[]
  at: Date
}

export function createStudyUseCases(ports: AppPorts) {
  async function startFreshWords(
    context: SeenContext,
    filter: string,
    pool: readonly VocabularyItem[],
    size: number,
    language: LanguageCode,
  ): Promise<VocabularyItem[]> {
    const seen = await ports.seenWords.loadSeenWords(context, filter, language)
    const selection = selectFreshWords(pool, seen, size, () => ports.random.next())
    const next = new Map(selection.reset ? [] : seen)
    const now = ports.clock.now().getTime()
    for (const word of selection.words) next.set(word.id, now)
    await ports.seenWords.saveSeenWords(context, filter, next, language)
    return selection.words
  }

  async function startStudySession(request: StudySessionRequest): Promise<{
    pool: VocabularyItem[]
    selected: VocabularyItem[]
  }> {
    const pool = await ports.vocabulary.getStudyWords(
      request.language,
      request.level,
      request.translationLanguage,
    )
    const selected = await startFreshWords(
      'flashcards',
      request.level,
      pool,
      request.size,
      request.language,
    )
    return { pool, selected }
  }

  async function startPracticeSession(request: StudySessionRequest): Promise<{
    pool: VocabularyItem[]
    selected: VocabularyItem[]
  }> {
    const pool = await ports.vocabulary.getStudyWords(
      request.language,
      request.level,
      request.translationLanguage,
    )
    const selected = await startFreshWords(
      'quiz',
      request.level,
      pool,
      request.size,
      request.language,
    )
    return { pool, selected }
  }

  async function recordReview(request: RecordReviewRequest): Promise<ReviewProgress> {
    const current = request.progress.get(request.itemId) ?? initialProgress(request.itemId)
    const next = schedule(current, request.rating, request.today)
    await ports.progress.save(next)
    await ports.reviewLog.log(request.itemId, request.rating, request.at, request.language)
    return next
  }

  async function finishQuiz(request: FinishQuizRequest) {
    const score = computeQuizScore(request.answers)
    await ports.quizSessions.save({
      at: request.at.toISOString(),
      language: request.language,
      level: request.level,
      mode: request.mode,
      correct: score.correct,
      wrong: score.wrong,
    })
    return score
  }

  async function resetSeen(context: SeenContext, filter: string, language: LanguageCode) {
    await ports.seenWords.clearSeenWords(context, filter, language)
  }

  async function recordActivity(date: LocalDate) {
    await ports.planner.recordActivity(date)
  }

  return {
    startFreshWords,
    startStudySession,
    startPracticeSession,
    recordReview,
    finishQuiz,
    resetSeen,
    recordActivity,
  }
}
