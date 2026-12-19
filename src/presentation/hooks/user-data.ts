import type { Deck } from '../../domain/deck'
import { LISTENING_KINDS, type ListeningResource } from '../../domain/listening'
import type { ReviewEvent, ReviewProgress } from '../../domain/review'
import type { SlangEntry } from '../../domain/slang'
import type { VocabularyItem } from '../../domain/vocabulary'
import type { Language, TranslationLanguage } from '../../domain/vocabulary'
import {
  ALL_LEVELS,
  JLPT_LEVELS,
  PARTS_OF_SPEECH,
  REGISTERS,
  type Register,
} from '../../domain/vocabulary'
import type { StudyDay } from '../../domain/study-plan/planner'
import type { QuizSessionRecord } from '../../domain/quiz'
import { db } from '../../infrastructure/storage/db'
import { parseProgressExport } from '../../infrastructure/storage/progress-transfer'

const USER_DATA_VERSION = 1

interface SettingRow {
  key: string
  value: unknown
}

export interface UserData {
  progress: ReviewProgress[]
  customWords: VocabularyItem[]
  favorites: string[]
  settings: SettingRow[]
  studyDays: StudyDay[]
  decks: Deck[]
  reviewEvents: ReviewEvent[]
  listeningResources: ListeningResource[]
  slangEntries: SlangEntry[]
  quizSessions: QuizSessionRecord[]
}

export type UserDataImportResult =
  | { ok: true; data: UserData }
  | { ok: false }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isString)
}

function isOptionalString(value: unknown): value is string | undefined {
  return value === undefined || typeof value === 'string'
}

function isValidDate(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(new Date(value).getTime())
}

function parseVocabularyItem(value: unknown): VocabularyItem | null {
  if (!isRecord(value)) return null

  const {
    id,
    lemma,
    partOfSpeech,
    translations,
    register,
    level,
    theme,
    source,
    article,
    gender,
    ipa,
    example,
    exampleTranslation,
    region,
  } = value

  if (typeof id !== 'string' || id.length === 0) return null
  if (typeof lemma !== 'string' || lemma.trim() === '') return null
  const language = value.language === undefined ? 'fr' : value.language
  if (language !== 'fr' && language !== 'en' && language !== 'ja') return null
  if (!PARTS_OF_SPEECH.includes(partOfSpeech as never)) return null
  if (!isStringArray(translations) || translations.length === 0) return null
  if (translations.some((translation) => translation.trim() === '')) return null
  if (!REGISTERS.includes(register as Register)) return null
  const allowedLevels: readonly string[] = [...ALL_LEVELS, ...JLPT_LEVELS, 'UNLEVELED']
  if (typeof level !== 'string' || !allowedLevels.includes(level)) return null
  if (typeof theme !== 'string' || theme.trim() === '') return null
  if (typeof source !== 'string' || source.trim() === '') return null
  if (!isOptionalString(article) || !isOptionalString(ipa)) return null
  if (!isOptionalString(example) || !isOptionalString(exampleTranslation)) return null
  if (!isOptionalString(region)) return null
  if (!isOptionalString(value.reading) || !isOptionalString(value.romanization)) return null
  if (
    value.translationLanguage !== undefined &&
    value.translationLanguage !== 'pt' &&
    value.translationLanguage !== 'en'
  ) {
    return null
  }
  if (
    value.ptOrigin !== undefined &&
    value.ptOrigin !== 'humana' &&
    value.ptOrigin !== 'automatica'
  ) {
    return null
  }
  if (gender !== undefined && gender !== 'masculine' && gender !== 'feminine') {
    return null
  }

  return {
    id,
    language: language as Language,
    lemma,
    partOfSpeech: partOfSpeech as VocabularyItem['partOfSpeech'],
    article,
    gender: gender as VocabularyItem['gender'],
    ipa,
    translations,
    example,
    exampleTranslation,
    register: register as Register,
    region,
    ...(value.reading !== undefined ? { reading: value.reading } : {}),
    ...(value.romanization !== undefined ? { romanization: value.romanization } : {}),
    ...(value.translationLanguage !== undefined
      ? { translationLanguage: value.translationLanguage as TranslationLanguage }
      : {}),
    ...(value.ptOrigin !== undefined
      ? { ptOrigin: value.ptOrigin as VocabularyItem['ptOrigin'] }
      : {}),
    level: level as VocabularyItem['level'],
    theme,
    source,
  }
}

function parseDeck(value: unknown): Deck | null {
  if (!isRecord(value)) return null

  const { id, name, description, kind, theme, wordIds } = value

  if (typeof id !== 'string' || id.length === 0) return null
  if (typeof name !== 'string' || name.trim() === '') return null
  if (typeof description !== 'string') return null
  if (kind !== 'platform' && kind !== 'personal') return null
  if (!isOptionalString(theme)) return null
  if (!isStringArray(wordIds)) return null

  return { id, name, description, kind, theme, wordIds }
}

function parseListeningResource(value: unknown): ListeningResource | null {
  if (!isRecord(value)) return null

  const { id, title, description, kind, level, url, source, language } = value

  if (typeof id !== 'string' || id.length === 0) return null
  if (typeof title !== 'string' || title.trim() === '') return null
  if (typeof description !== 'string' || typeof source !== 'string') return null
  if (typeof url !== 'string' || url.trim() === '') return null
  if (!LISTENING_KINDS.includes(kind as never)) return null
  const listeningLevels: readonly string[] = [...ALL_LEVELS, ...JLPT_LEVELS]
  if (typeof level !== 'string' || !listeningLevels.includes(level)) return null
  if (language !== undefined && language !== 'fr' && language !== 'en' && language !== 'ja') {
    return null
  }

  return {
    id,
    ...(language ? { language: language as Language } : {}),
    title,
    description,
    kind: kind as ListeningResource['kind'],
    level: level as ListeningResource['level'],
    url,
    source,
  }
}

function parseSlangEntry(value: unknown): SlangEntry | null {
  if (!isRecord(value)) return null

  const { id, expression, meaning, example, language, reading } = value
  if (typeof id !== 'string' || id === '') return null
  if (typeof expression !== 'string' || expression.trim() === '') return null
  if (typeof meaning !== 'string' || meaning.trim() === '') return null
  if (!isOptionalString(example) || !isOptionalString(reading)) return null
  if (language !== undefined && language !== 'fr' && language !== 'en' && language !== 'ja') {
    return null
  }

  return {
    id,
    ...(language ? { language: language as Language } : {}),
    expression,
    meaning,
    example: example?.trim() || undefined,
    reading: reading?.trim() || undefined,
  }
}

function parseStudyDay(value: unknown): StudyDay | null {
  if (!isRecord(value)) return null

  const { date, cards, goal } = value

  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  if (!Number.isInteger(cards) || (cards as number) < 0) return null
  if (!Number.isInteger(goal) || (goal as number) < 0) return null

  return { date, cards: cards as number, goal: goal as number }
}

function parseSetting(value: unknown): SettingRow | null {
  if (!isRecord(value) || typeof value.key !== 'string') return null
  return { key: value.key, value: value.value }
}

function parseReviewEvent(value: unknown): ReviewEvent | null {
  if (!isRecord(value)) return null

  const { id, wordId, rating, at, language } = value

  if (typeof wordId !== 'string' || wordId.length === 0) return null
  if (rating !== 'again' && rating !== 'hard' && rating !== 'good' && rating !== 'easy') {
    return null
  }
  if (!isValidDate(at)) return null
  if (id !== undefined && (!Number.isInteger(id) || (id as number) < 1)) return null
  if (language !== undefined && language !== 'fr' && language !== 'en' && language !== 'ja') {
    return null
  }

  return {
    id: id as number | undefined,
    ...(language ? { language: language as Language } : {}),
    wordId,
    rating,
    at,
  }
}

function parseQuizSession(value: unknown): QuizSessionRecord | null {
  if (!isRecord(value)) return null

  const { id, at, language, level, mode, correct, wrong } = value
  const allowedLevels: readonly string[] = [...ALL_LEVELS, ...JLPT_LEVELS, 'ALL', 'UNLEVELED']
  if (id !== undefined && (!Number.isInteger(id) || (id as number) < 1)) return null
  if (!isValidDate(at)) return null
  if (language !== 'fr' && language !== 'en' && language !== 'ja') return null
  if (typeof level !== 'string' || !allowedLevels.includes(level)) return null
  if (mode !== 'quiz' && mode !== 'free') return null
  if (!Number.isInteger(correct) || (correct as number) < 0) return null
  if (!Number.isInteger(wrong) || (wrong as number) < 0) return null

  return {
    ...(id !== undefined ? { id: id as number } : {}),
    at,
    language: language as Language,
    level: level as QuizSessionRecord['level'],
    mode,
    correct: correct as number,
    wrong: wrong as number,
  }
}

function parseList<T>(
  value: unknown,
  parse: (entry: unknown) => T | null,
  uniqueKey?: (entry: T) => string,
): T[] | null {
  if (!Array.isArray(value)) return null

  const result: T[] = []
  const seen = new Set<string>()

  for (const raw of value) {
    const entry = parse(raw)
    if (!entry) return null

    if (uniqueKey) {
      const key = uniqueKey(entry)
      if (seen.has(key)) return null
      seen.add(key)
    }

    result.push(entry)
  }

  return result
}

export async function serializeUserData(now: Date = new Date()): Promise<string> {
  const [
    progress,
    customWords,
    favorites,
    settings,
    studyDays,
    decks,
    reviewEvents,
    listeningResources,
    slangEntries,
    quizSessions,
  ] = await Promise.all([
    db.progress.toArray(),
    db.customWords.toArray(),
    db.favorites.toArray(),
    db.settings.toArray(),
    db.studyDays.toArray(),
    db.decks.toArray(),
    db.reviewEvents.toArray(),
    db.listeningResources.toArray(),
    db.slangEntries.toArray(),
    db.quizSessions.toArray(),
  ])

  return JSON.stringify(
    {
      version: USER_DATA_VERSION,
      exportedAt: now.toISOString(),
      progress,
      customWords,
      favorites: favorites.map((favorite) => favorite.id),
      settings,
      studyDays,
      decks,
      reviewEvents,
      listeningResources,
      slangEntries,
      quizSessions,
    },
    null,
    2,
  )
}

export function parseUserData(text: string): UserDataImportResult {
  let raw: unknown

  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false }
  }

  if (!isRecord(raw) || raw.version !== USER_DATA_VERSION) {
    return { ok: false }
  }

  const progressResult = parseProgressExport(
    JSON.stringify({ version: 1, progress: raw.progress }),
  )
  if (!progressResult.ok) return { ok: false }

  const customWords = parseList(
    raw.customWords,
    parseVocabularyItem,
    (item) => item.id,
  )
  const favorites = isStringArray(raw.favorites) ? raw.favorites : null
  const settings = parseList(raw.settings, parseSetting, (setting) => setting.key)
  const studyDays = parseList(raw.studyDays, parseStudyDay, (day) => day.date)
  const decks = parseList(raw.decks, parseDeck, (deck) => deck.id)
  const reviewEvents = parseList(raw.reviewEvents, parseReviewEvent)
  const listeningResources = parseList(
    raw.listeningResources === undefined ? [] : raw.listeningResources,
    parseListeningResource,
    (resource) => resource.id,
  )
  const slangEntries = parseList(
    raw.slangEntries === undefined ? [] : raw.slangEntries,
    parseSlangEntry,
    (entry) => entry.id,
  )
  const quizSessions = parseList(
    raw.quizSessions === undefined ? [] : raw.quizSessions,
    parseQuizSession,
  )

  if (
    !customWords ||
    !favorites ||
    !settings ||
    !studyDays ||
    !decks ||
    !reviewEvents ||
    !listeningResources ||
    !slangEntries ||
    !quizSessions
  ) {
    return { ok: false }
  }

  if (new Set(favorites).size !== favorites.length) return { ok: false }

  return {
    ok: true,
    data: {
      progress: progressResult.progress,
      customWords,
      favorites,
      settings,
      studyDays,
      decks,
      reviewEvents,
      listeningResources,
      slangEntries,
      quizSessions,
    },
  }
}

export async function importUserData(text: string): Promise<UserDataImportResult> {
  const result = parseUserData(text)
  if (!result.ok) return result

  const { data } = result

  await db.transaction(
    'rw',
    [
      db.progress,
      db.customWords,
      db.favorites,
      db.settings,
      db.studyDays,
      db.decks,
      db.reviewEvents,
      db.listeningResources,
      db.slangEntries,
      db.quizSessions,
    ],
    async () => {
      await Promise.all([
        db.progress.clear(),
        db.customWords.clear(),
        db.favorites.clear(),
        db.settings.clear(),
        db.studyDays.clear(),
        db.decks.clear(),
        db.reviewEvents.clear(),
        db.listeningResources.clear(),
        db.slangEntries.clear(),
        db.quizSessions.clear(),
      ])

      await db.progress.bulkPut(data.progress)
      await db.customWords.bulkPut(data.customWords)
      await db.favorites.bulkPut(data.favorites.map((id) => ({ id })))
      await db.settings.bulkPut(data.settings)
      await db.studyDays.bulkPut(data.studyDays)
      await db.decks.bulkPut(data.decks)
      await db.reviewEvents.bulkPut(data.reviewEvents)
      await db.listeningResources.bulkPut(data.listeningResources)
      await db.slangEntries.bulkPut(data.slangEntries)
      await db.quizSessions.bulkPut(data.quizSessions)
    },
  )

  return result
}
