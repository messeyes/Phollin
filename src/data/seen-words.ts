import type { VocabularyItem } from '../domain/vocabulary'
import { db } from './db'
import { selectFreshWords } from '../study/selection'

export type SeenContext = 'flashcards' | 'quiz'

function storageKey(context: SeenContext, filter: string): string {
  return `seenWords:${context}:${filter}`
}

function parseSeen(value: unknown): Map<string, number> {
  const seen = new Map<string, number>()
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return seen
  for (const [id, timestamp] of Object.entries(value as Record<string, unknown>)) {
    if (typeof timestamp === 'number' && Number.isFinite(timestamp)) seen.set(id, timestamp)
  }
  return seen
}

async function loadSeenWords(context: SeenContext, filter: string): Promise<Map<string, number>> {
  const row = await db.settings.get(storageKey(context, filter))
  return parseSeen(row?.value)
}

async function saveSeenWords(
  context: SeenContext,
  filter: string,
  seen: ReadonlyMap<string, number>,
): Promise<void> {
  await db.settings.put({
    key: storageKey(context, filter),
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
): Promise<VocabularyItem[]> {
  const seen = await loadSeenWords(context, filter)
  const selection = selectFreshWords(pool, seen, size, random)
  const next = new Map(selection.reset ? [] : seen)

  for (const word of selection.words) next.set(word.id, now)
  await saveSeenWords(context, filter, next)

  return selection.words
}

export async function resetSeenWords(context: SeenContext, filter: string): Promise<void> {
  await db.settings.delete(storageKey(context, filter))
}
