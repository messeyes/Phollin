import sentencesData from './sentences.json'
import { shuffle } from '../study/selection'
import type { PartOfSpeech, TranslationLanguage, VocabularyItem } from '../vocabulary'

export const PRACTICE_LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'] as const
export type PracticeLevel = (typeof PRACTICE_LEVELS)[number]
export const MIN_PRACTICE_SENTENCES = 5

export interface PracticeTranslation {
  text: string
  id: string
}

export interface PracticeSentence {
  id: string
  level: PracticeLevel
  text: string
  reading: string
  blank: string
  pos: PartOfSpeech
  author: string
  pt: PracticeTranslation
  en?: PracticeTranslation
}

interface RawPracticeSentence extends Omit<PracticeSentence, 'level'> {
  level?: PracticeLevel
}

interface PracticeData {
  version: number
  source: string
  levels: Record<PracticeLevel, RawPracticeSentence[]>
}

export interface PracticeLevelSummary {
  level: PracticeLevel
  count: number
  available: boolean
}

export interface ClozePrompt {
  before: string
  after: string
}

export interface ClozeQuestion {
  sentence: PracticeSentence
  options: string[]
  correctIndex: number
  translation: string
  translationId: string
}

const data = sentencesData as unknown as PracticeData

export function getPracticeSentences(
  level: PracticeLevel,
  language: TranslationLanguage,
): PracticeSentence[] {
  return (data.levels[level] ?? [])
    .filter((entry) => Boolean(entry[language]))
    .map((entry) => ({ ...entry, level }))
}

export function practiceLevelSummary(
  language: TranslationLanguage,
): PracticeLevelSummary[] {
  return PRACTICE_LEVELS.map((level) => {
    const count = getPracticeSentences(level, language).length
    return { level, count, available: count >= MIN_PRACTICE_SENTENCES }
  })
}

export function clozePrompt(sentence: PracticeSentence): ClozePrompt {
  const index = sentence.text.indexOf(sentence.blank)
  if (index < 0) return { before: sentence.text, after: '' }
  return {
    before: sentence.text.slice(0, index),
    after: sentence.text.slice(index + sentence.blank.length),
  }
}

export function buildClozeQuestion(
  sentence: PracticeSentence,
  vocabulary: readonly VocabularyItem[],
  translationLanguage: TranslationLanguage,
  random: () => number = Math.random,
): ClozeQuestion | null {
  const translation = sentence[translationLanguage]
  if (!translation) return null
  const answer = sentence.blank
  const seen = new Set([answer])
  const distractors: string[] = []
  const candidates = shuffle(
    vocabulary.filter(
      (entry) =>
        entry.language === 'ja' &&
        entry.level === sentence.level &&
        entry.partOfSpeech === sentence.pos &&
        entry.lemma !== answer,
    ),
    random,
  )
  for (const candidate of candidates) {
    if (distractors.length >= 3) break
    if (!candidate.lemma || seen.has(candidate.lemma)) continue
    seen.add(candidate.lemma)
    distractors.push(candidate.lemma)
  }
  if (distractors.length < 3) return null
  const options = shuffle([answer, ...distractors], random)
  return {
    sentence,
    options,
    correctIndex: options.indexOf(answer),
    translation: translation.text,
    translationId: translation.id,
  }
}
