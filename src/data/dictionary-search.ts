import { normalizeWiktionaryWord } from '../dictionary/wiktionary'
import type { Level } from '../domain/vocabulary'
import type { WiktionaryEntry } from '../domain/wiktionary'
import { db } from './db'

export interface DictionarySearchOptions {
  query?: string
  level?: Level
  limit?: number
  offset?: number
}

export interface DictionarySearchResult {
  entries: WiktionaryEntry[]
  total: number
}

function loadEntries(
  ids: string[],
  level: Level | undefined,
): Promise<(WiktionaryEntry | undefined)[]> {
  return db.dictionaryEntries.bulkGet(ids).then((entries) =>
    level ? entries.filter((entry) => entry?.level === level) : entries,
  )
}

export async function searchDictionaryEntries(
  options: DictionarySearchOptions = {},
): Promise<DictionarySearchResult> {
  const normalized = normalizeWiktionaryWord(options.query ?? '')
  const limit = options.limit ?? 20
  const offset = options.offset ?? 0

  if (!normalized) {
    const collection = options.level
      ? db.dictionaryEntries.where('level').equals(options.level)
      : db.dictionaryEntries.orderBy('normalized')
    const total = await collection.count()
    const rows = await collection.offset(offset).limit(limit).toArray()
    return { entries: rows, total }
  }

  const collection = db.dictionaryIndex
    .where('key')
    .between(normalized, `${normalized}\uffff`, true, true)

  const total = await collection.count()
  const keys = await collection.offset(offset).limit(limit).toArray()
  const ids = [...new Set(keys.map((key) => key.entryId))]
  const entries = await loadEntries(ids, options.level)
  return {
    entries: entries.filter((entry) => entry !== undefined),
    total,
  }
}

export async function suggestDictionaryEntries(
  query: string,
  limit = 8,
): Promise<string[]> {
  const result = await searchDictionaryEntries({ query, limit: limit * 2 })
  return [...new Set(result.entries.map((entry) => entry.word))].slice(0, limit)
}
