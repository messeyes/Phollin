import type { VocabularyItem } from '../domain/vocabulary'

export type CardDirection = 'target-translation' | 'translation-target'

export interface OptionMeta {
  reading?: string
  romanization?: string
}

export interface SessionCard {
  item: VocabularyItem
  direction: CardDirection
}

export interface QuizQuestion {
  item: VocabularyItem
  direction: CardDirection
  options: string[]
  optionMeta: Record<string, OptionMeta>
  correctIndex: number
}

export function pickDirection(random: () => number = Math.random): CardDirection {
  return random() < 0.5 ? 'target-translation' : 'translation-target'
}

export function targetText(item: VocabularyItem): string {
  if (item.language === 'fr' && item.article) {
    return `${item.article}${item.article.endsWith("'") ? '' : ' '}${item.lemma}`
  }
  return item.lemma
}

export function frenchText(item: VocabularyItem): string {
  return targetText(item)
}

export function speechText(item: VocabularyItem): string {
  if (item.language === 'ja' && item.reading) return item.reading
  return targetText(item)
}

export function translationText(item: VocabularyItem): string {
  return item.translations.join(', ')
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
    direction === 'target-translation' ? entry.translations[0] ?? '' : targetText(entry)

  const answer = textOf(item)
  const seen = new Set([answer])
  const distractors: string[] = []
  const optionMeta: Record<string, OptionMeta> = {}
  if (direction === 'translation-target') {
    optionMeta[answer] = { reading: item.reading, romanization: item.romanization }
  }
  const groups: Array<(entry: VocabularyItem) => boolean> = [
    (entry) => entry.level === item.level && entry.partOfSpeech === item.partOfSpeech,
    (entry) => entry.level === item.level,
    (entry) => entry.partOfSpeech === item.partOfSpeech,
  ]

  for (const matches of groups) {
    if (distractors.length >= 3) break
    const companions = shuffle(
      vocabulary.filter(
        (entry) =>
          entry.id !== item.id && entry.language === item.language && matches(entry),
      ),
      random,
    )

    for (const companion of companions) {
      const text = textOf(companion)
      if (!text || seen.has(text)) continue

      seen.add(text)
      distractors.push(text)
      if (direction === 'translation-target') {
        optionMeta[text] = {
          reading: companion.reading,
          romanization: companion.romanization,
        }
      }

      if (distractors.length === 3) break
    }
  }

  if (distractors.length === 0) return null

  const options = shuffle([answer, ...distractors], random)

  return {
    item,
    direction,
    options,
    optionMeta,
    correctIndex: options.indexOf(answer),
  }
}
