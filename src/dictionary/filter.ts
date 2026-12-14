import type { Level, VocabularyItem } from '../domain/vocabulary'
import { frenchText } from '../study/session'
import { normalizeKey } from './text-analysis'

export interface VocabularyFilters {
  query: string
  level: Level | 'all'
  theme: string | 'all'
  favoritesOnly: boolean
}

export const EMPTY_FILTERS: VocabularyFilters = {
  query: '',
  level: 'all',
  theme: 'all',
  favoritesOnly: false,
}

export function filterVocabulary(
  vocabulary: readonly VocabularyItem[],
  filters: VocabularyFilters,
  favorites: ReadonlySet<string>,
): VocabularyItem[] {
  const query = normalizeKey(filters.query.trim())

  return vocabulary.filter((item) => {
    if (filters.level !== 'all' && item.level !== filters.level) return false
    if (filters.theme !== 'all' && item.theme !== filters.theme) return false
    if (filters.favoritesOnly && !favorites.has(item.id)) return false
    if (!query) return true

    return normalizeKey(
      `${frenchText(item)} ${item.translations.join(' ')}`,
    ).includes(query)
  })
}
