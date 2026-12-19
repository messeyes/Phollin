import type { VocabularyItem } from '../../domain/vocabulary'
import { db } from './db'
import { selectFreshWords } from '../../domain/study/selection'
import { languageKey, type LanguageCode } from '../../domain/language/config'

export type SeenContext = 'flashcards' | 'quiz'

function storageKey(language: LanguageCode, context: SeenContext, filter: string): string {
  return languageKey(language, `seenWords:${context}:${filter}`)
}

function parseSeen(value: unknown): Map<string, number> {
  const seen = new Map<string, number>()
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return seen
  for (const [id, timestamp] of Object.entries(value as Record<string, unknown>)) {
    if (typeof timestamp === 'number' && Number.isFinite(timestamp)) seen.set(id, timestamp)
  }
  return seen
}

async function loadSeenWords(
  context: SeenContext,
  filter: string,
  language: LanguageCode,
): Promise<Map<string, number>> {
  const key = storageKey(language, context, filter)
  let row = await db.settings.get(key)
  if (!row && language === 'fr') row = await db.settings.get(`seenWords:${context}:${filter}`)
  return parseSeen(row?.value)
}

async function saveSeenWords(
  context: SeenContext,
  filter: string,
  seen: ReadonlyMap<string, number>,
  language: LanguageCode,
): Promise<void> {
  await db.settings.put({
    key: storageKey(language, context, filter),
    value: Object.fromEntries(seen),
  })
}

export async function buildFreshWords(
  context: SeenContext,
  filter: string,
  pool: readonly VocabularyItem[],
  size: number,
  now: number = Date.now(),
  random: () => number = Math.random,
  language: LanguageCode = 'fr',
): Promise<VocabularyItem[]> {
  const seen = await loadSeenWords(context, filter, language)
  const selection = selectFreshWords(pool, seen, size, random)
  const next = new Map(selection.reset ? [] : seen)

  for (const word of selection.words) next.set(word.id, now)
  await saveSeenWords(context, filter, next, language)

  return selection.words
}

export async function resetSeenWords(
  context: SeenContext,
  filter: string,
  language: LanguageCode = 'fr',
): Promise<void> {
  await db.settings.delete(storageKey(language, context, filter))
}
