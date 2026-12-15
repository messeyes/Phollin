import { normalizeWiktionaryWord } from '../dictionary/wiktionary'
import type { Level } from '../domain/vocabulary'
import type { WiktionaryEntry } from '../domain/wiktionary'
import { db } from './db'

export interface DictionarySearchOptions {
  query?: string
  letter?: string
  level?: Level
  limit?: number
  offset?: number
}

export interface DictionarySearchResult {
  entries: WiktionaryEntry[]
  total: number
}

export async function searchDictionaryEntries(
  options: DictionarySearchOptions = {},
): Promise<DictionarySearchResult> {
  const normalized = normalizeWiktionaryWord(options.query ?? '')
  const limit = Math.max(0, options.limit ?? 20)
  const offset = Math.max(0, options.offset ?? 0)

  if (!normalized) {
    const letter = normalizeWiktionaryWord(options.letter ?? '')
    const base = letter
      ? db.dictionaryEntries.where('normalized').between(letter, `${letter}\uffff`, true, true)
      : db.dictionaryEntries.orderBy('normalized')
    const collection = options.level
      ? base.filter((entry) => entry.level === options.level)
      : base
    const total = await collection.count()
    const rows = await collection.offset(offset).limit(limit).toArray()
    return { entries: rows, total }
  }

  const exact = (await db.dictionaryEntries.where('normalized').equals(normalized).toArray())
    .filter((entry) => !options.level || entry.level === options.level)
    .sort(
      (left, right) =>
        left.word.localeCompare(right.word, 'fr') ||
        left.partOfSpeech.localeCompare(right.partOfSpeech),
    )
  const seen = new Set(exact.map((entry) => entry.id))
  const entries: WiktionaryEntry[] = []
  let total = exact.length

  const addPageEntry = (entry: WiktionaryEntry, position: number) => {
    if (position >= offset && position < offset + limit) entries.push(entry)
  }

  exact.forEach((entry, index) => addPageEntry(entry, index))

  const prefix = db.dictionaryEntries.where('searchKeys').startsWith(normalized)
  await prefix.each((row) => {
    if (seen.has(row.id)) return
    seen.add(row.id)
    if (options.level && row.level !== options.level) return
    addPageEntry(row, total)
    total += 1
  })

  return { entries, total }
}

export async function suggestDictionaryEntries(
  query: string,
  limit = 8,
): Promise<string[]> {
  const result = await searchDictionaryEntries({ query, limit: limit * 2 })
  return [...new Set(result.entries.map((entry) => entry.word))].slice(0, limit)
}
