import type {
  KanjiEntry,
  KanjiLevel,
} from '../../domain/japanese/kanji'
import { kanjiMeanings, kanjiReading } from '../../domain/japanese/kanji'
import type { TranslationLanguage, VocabularyItem } from '../../domain/vocabulary'

export function kanjiVocabularyId(kanji: string): string {
  return `kanji:${kanji}`
}

export function kanjiToVocabulary(
  entry: KanjiEntry,
  translationLanguage: TranslationLanguage,
  level: KanjiLevel | 'UNLEVELED' = 'UNLEVELED',
): VocabularyItem {
  const meaning = kanjiMeanings(entry, translationLanguage)[0] ?? ''
  return {
    id: kanjiVocabularyId(entry.kanji),
    language: 'ja',
    lemma: entry.kanji,
    partOfSpeech: 'OTHER',
    translations: meaning ? [meaning] : [],
    register: 'neutral',
    level,
    theme: 'kanji',
    source: 'kanji',
    reading: kanjiReading(entry),
    translationLanguage,
    ptOrigin: translationLanguage === 'pt' ? 'automatica' : undefined,
  }
}
