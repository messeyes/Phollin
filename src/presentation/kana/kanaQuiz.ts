import type { KanaItem, KanaQuestion, KanaScript } from '../../domain/japanese/kana'
import type { QuizQuestion } from '../../domain/study/session'
import type { VocabularyItem } from '../../domain/vocabulary'

export function kanaItemId(script: KanaScript, item: KanaItem): string {
  return `kana:${script}:${item.kana}`
}

export function kanaItemToVocabulary(script: KanaScript, item: KanaItem): VocabularyItem {
  return {
    id: kanaItemId(script, item),
    language: 'ja',
    lemma: item.kana,
    partOfSpeech: 'OTHER',
    translations: [item.romaji],
    register: 'neutral',
    level: 'UNLEVELED',
    theme: 'kana',
    source: 'kana',
    reading: item.kana,
    romanization: item.romaji,
  }
}

export function kanaQuestionToQuizQuestion(question: KanaQuestion): QuizQuestion {
  return {
    item: kanaItemToVocabulary(question.script, question.item),
    direction: question.direction === 'kana-to-romaji' ? 'target-translation' : 'translation-target',
    options: question.options,
    optionMeta: {},
    correctIndex: question.correctIndex,
  }
}
