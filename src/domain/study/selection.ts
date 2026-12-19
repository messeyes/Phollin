export type SeenContext = 'flashcards' | 'quiz'

import type { VocabularyItem } from '../vocabulary'

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items]

  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1))
    const current = result[index]
    result[index] = result[swapIndex]
    result[swapIndex] = current
  }

  return result
}

export interface FreshSelection {
  words: VocabularyItem[]
  reset: boolean
}

export function selectFreshWords(
  pool: readonly VocabularyItem[],
  seen: ReadonlyMap<string, number>,
  size: number,
  random: () => number = Math.random,
): FreshSelection {
  const limit = Math.max(0, Math.floor(size))
  const unseen = pool.filter((word) => !seen.has(word.id))

  if (unseen.length === 0) {
    if (pool.length === 0) return { words: [], reset: false }
    return { words: shuffle(pool, random).slice(0, limit), reset: true }
  }

  const ordered = [
    ...shuffle(unseen, random),
    ...shuffle(
      pool.filter((word) => seen.has(word.id)),
      random,
    ).sort((left, right) => (seen.get(left.id) ?? 0) - (seen.get(right.id) ?? 0)),
  ]

  return { words: ordered.slice(0, limit), reset: false }
}
