import {
  PERSONAL_LEVEL,
  PERSONAL_THEME,
  type VocabularyItem,
} from '../domain/vocabulary'

export const PERSONAL_SOURCE = 'meu-texto'

export function createCustomWord(lemma: string, translation: string): VocabularyItem {
  const cleanLemma = lemma.trim().toLowerCase()

  return {
    id: `fr:${cleanLemma}:OTHER`,
    language: 'fr',
    lemma: cleanLemma,
    partOfSpeech: 'OTHER',
    translations: [translation.trim()],
    register: 'neutral',
    level: PERSONAL_LEVEL,
    theme: PERSONAL_THEME,
    source: PERSONAL_SOURCE,
  }
}

export function mergeVocabulary(
  base: readonly VocabularyItem[],
  custom: readonly VocabularyItem[],
): VocabularyItem[] {
  const byId = new Map(base.map((item) => [item.id, item]))

  for (const item of custom) {
    byId.set(item.id, item)
  }

  return [...byId.values()]
}
