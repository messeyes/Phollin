import kanjiData from './kanji.json'
import type { TranslationLanguage } from '../vocabulary'

export const KANJI_LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'] as const
export type KanjiLevel = (typeof KANJI_LEVELS)[number]

export interface KanjiEntry {
  kanji: string
  on: string[]
  kun: string[]
  en: string[]
  pt: string[]
  strokes: number
  grade: number
}

export interface KanjiLesson {
  id: string
  level: KanjiLevel
  index: number
  entries: KanjiEntry[]
}

interface KanjiData {
  version: number
  source: string
  levels: Record<KanjiLevel, KanjiEntry[]>
}

const data = kanjiData as unknown as KanjiData
const LESSON_SIZE = 10

const lessonsByLevel = new Map<KanjiLevel, KanjiLesson[]>()
const levelByKanji = new Map<string, KanjiLevel>()
const entryByKanji = new Map<string, KanjiEntry>()

for (const level of KANJI_LEVELS) {
  for (const entry of data.levels[level]) {
    levelByKanji.set(entry.kanji, level)
    entryByKanji.set(entry.kanji, entry)
  }
}

export function getKanjiEntries(level: KanjiLevel): KanjiEntry[] {
  return data.levels[level]
}

export function getAllKanji(): KanjiEntry[] {
  return KANJI_LEVELS.flatMap((level) => data.levels[level])
}

export function getKanjiEntry(kanji: string): KanjiEntry | undefined {
  return entryByKanji.get(kanji)
}

export function getKanjiLevel(kanji: string): KanjiLevel | undefined {
  return levelByKanji.get(kanji)
}

export function getKanjiLessons(level: KanjiLevel): KanjiLesson[] {
  const cached = lessonsByLevel.get(level)
  if (cached) return cached
  const entries = getKanjiEntries(level)
  const lessons: KanjiLesson[] = []
  for (let index = 0; index < entries.length; index += LESSON_SIZE) {
    lessons.push({
      id: `${level}-${lessons.length + 1}`,
      level,
      index: lessons.length,
      entries: entries.slice(index, index + LESSON_SIZE),
    })
  }
  lessonsByLevel.set(level, lessons)
  return lessons
}

export function getKanjiLesson(level: KanjiLevel, lessonId: string): KanjiLesson | undefined {
  return getKanjiLessons(level).find((lesson) => lesson.id === lessonId)
}

export const KANJI_LESSON_TOTAL = KANJI_LEVELS.reduce(
  (total, level) => total + getKanjiLessons(level).length,
  0,
)

export function kanjiMeanings(entry: KanjiEntry, language: TranslationLanguage): string[] {
  return language === 'pt' ? entry.pt : entry.en
}

export function filterKanjiForLanguage(
  entries: readonly KanjiEntry[],
  language: TranslationLanguage,
): KanjiEntry[] {
  return entries.filter((entry) => kanjiMeanings(entry, language).length > 0)
}

export function kanjiReading(entry: KanjiEntry): string {
  return entry.on[0] ?? entry.kun[0] ?? entry.kanji
}
