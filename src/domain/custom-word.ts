import type { LanguageCode } from './language/config'
import { PERSONAL_LEVEL, PERSONAL_THEME, type VocabularyItem } from './vocabulary'

const PERSONAL_SOURCE = 'meu-texto'

export function createCustomWord(
  lemma: string,
  translation: string,
  language: LanguageCode = 'fr',
): VocabularyItem {
  const cleanLemma = language === 'ja' ? lemma.trim() : lemma.trim().toLowerCase()
  return {
    id: `${language}:${cleanLemma}:OTHER`,
    language,
    lemma: cleanLemma,
    partOfSpeech: 'OTHER',
    translations: [translation.trim()],
    register: 'neutral',
    level: PERSONAL_LEVEL,
    theme: PERSONAL_THEME,
    source: PERSONAL_SOURCE,
  }
}

