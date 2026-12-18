import type { LocalDate } from '../domain/dates'
import { isDue, type ReviewProgress } from '../domain/review'
import type { VocabularyItem } from '../domain/vocabulary'

export type CardDirection = 'fr-pt' | 'pt-fr'

export interface DailyLimits {
  reviews: number
  newCards: number
}

export const DEFAULT_DAILY_LIMITS: DailyLimits = { reviews: 20, newCards: 10 }

export interface SessionCard {
  item: VocabularyItem
  direction: CardDirection
}

export interface QuizQuestion {
  item: VocabularyItem
  direction: CardDirection
  options: string[]
  correctIndex: number
}

export function pickDirection(random: () => number = Math.random): CardDirection {
  return random() < 0.5 ? 'fr-pt' : 'pt-fr'
}

export function frenchText(item: VocabularyItem): string {
  if (!item.article) return item.lemma
  return `${item.article}${item.article.endsWith("'") ? '' : ' '}${item.lemma}`
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items]

  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1))
    const current = result[index]
    result[index] = result[swapIndex]
    result[swapIndex] = current
  }

  return result
}

export function buildDailySession(
  vocabulary: readonly VocabularyItem[],
  progressById: ReadonlyMap<string, ReviewProgress>,
  today: LocalDate,
  limits: DailyLimits = DEFAULT_DAILY_LIMITS,
  random: () => number = Math.random,
): SessionCard[] {
  const vocabularyIds = new Set(vocabulary.map((item) => item.id))
  const introducedToday = [...progressById.values()].filter(
    (progress) => progress.introducedOn === today && vocabularyIds.has(progress.id),
  ).length

  const due = vocabulary
    .filter((item) => {
      const progress = progressById.get(item.id)
      return progress !== undefined && isDue(progress, today)
    })
    .sort((left, right) => {
      const leftDue = progressById.get(left.id)?.nextReview ?? ''
      const rightDue = progressById.get(right.id)?.nextReview ?? ''
      return leftDue.localeCompare(rightDue)
    })
    .slice(0, limits.reviews)

  const newCards = vocabulary
    .filter((item) => !progressById.has(item.id))
    .slice(0, Math.max(0, limits.newCards - introducedToday))

  return [...due, ...newCards].map((item) => ({
    item,
    direction: pickDirection(random),
  }))
}

export function buildFlashcardSession(
  vocabulary: readonly VocabularyItem[],
  progressById: ReadonlyMap<string, ReviewProgress>,
  size: number,
  random: () => number = Math.random,
): VocabularyItem[] {
  const score = (item: VocabularyItem) => {
    const progress = progressById.get(item.id)
    return progress ? progress.repetitions + progress.ease : 0
  }

  return shuffle(vocabulary, random)
    .sort((left, right) => score(left) - score(right))
    .slice(0, Math.max(0, Math.floor(size)))
}

export function buildFreeSession(
  vocabulary: readonly VocabularyItem[],
  size = DEFAULT_DAILY_LIMITS.reviews,
  random: () => number = Math.random,
): SessionCard[] {
  return shuffle(vocabulary, random)
    .slice(0, size)
    .map((item) => ({ item, direction: pickDirection(random) }))
}

export function buildSelectionSession(
  vocabulary: readonly VocabularyItem[],
  random: () => number = Math.random,
): SessionCard[] {
  return shuffle(vocabulary, random).map((item) => ({
    item,
    direction: pickDirection(random),
  }))
}

export function buildQuizQuestion(
  item: VocabularyItem,
  vocabulary: readonly VocabularyItem[],
  direction: CardDirection,
  random: () => number = Math.random,
): QuizQuestion | null {
  const textOf = (entry: VocabularyItem) =>
    direction === 'fr-pt' ? entry.translations[0] ?? '' : frenchText(entry)

  const answer = textOf(item)
  const seen = new Set([answer])
  const distractors: string[] = []
  const groups: Array<(entry: VocabularyItem) => boolean> = [
    (entry) => entry.level === item.level && entry.partOfSpeech === item.partOfSpeech,
    (entry) => entry.level === item.level,
    (entry) => entry.partOfSpeech === item.partOfSpeech,
  ]

  for (const matches of groups) {
    if (distractors.length >= 3) break
    const companions = shuffle(
      vocabulary.filter((entry) => entry.id !== item.id && matches(entry)),
      random,
    )

    for (const companion of companions) {
      const text = textOf(companion)
      if (!text || seen.has(text)) continue

      seen.add(text)
      distractors.push(text)

      if (distractors.length === 3) break
    }
  }

  if (distractors.length === 0) return null

  const options = shuffle([answer, ...distractors], random)

  return {
    item,
    direction,
    options,
    correctIndex: options.indexOf(answer),
  }
}
