import { normalizeWiktionaryWord } from '../../domain/dictionary/normalize'
import type { Level } from '../../domain/vocabulary'
import type { LanguageCode } from '../../domain/language/config'
import type { WiktionaryEntry } from '../../domain/wiktionary'
import { db } from './db'

export interface DictionarySearchOptions {
  language?: LanguageCode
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
  const language = options.language ?? 'fr'
  const normalized = normalizeWiktionaryWord(options.query ?? '', language)
  const limit = Math.max(0, options.limit ?? 20)
  const offset = Math.max(0, options.offset ?? 0)
  const matches = (entry: WiktionaryEntry) =>
    (entry.language ?? 'fr') === language && (!options.level || entry.level === options.level)

  if (!normalized) {
    const letter = normalizeWiktionaryWord(options.letter ?? '', language)
    const base = letter
      ? db.dictionaryEntries.where('normalized').between(letter, `${letter}\uffff`, true, true)
      : language === 'fr'
        ? db.dictionaryEntries.orderBy('normalized')
        : db.dictionaryEntries.toCollection()
    const collection = base.filter(matches)
    const total = await collection.count()
    const rows = await collection.offset(offset).limit(limit).toArray()
    return { entries: rows, total }
  }

  const exact = (await db.dictionaryEntries.where('normalized').equals(normalized).toArray())
    .filter(matches)
    .sort(
      (left, right) =>
        left.word.localeCompare(right.word, language) ||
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
    if (!matches(row)) return
    addPageEntry(row, total)
    total += 1
  })

  return { entries, total }
}

export async function suggestDictionaryEntries(
  query: string,
  limit = 8,
  language: LanguageCode = 'fr',
): Promise<string[]> {
  const result = await searchDictionaryEntries({ query, language, limit: limit * 2 })
  return [...new Set(result.entries.map((entry) => entry.word))].slice(0, limit)
}
