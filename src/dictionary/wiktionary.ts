import type { WiktionaryEntry, WiktionaryIndex } from '../domain/wiktionary'

const shards = new Map<string, WiktionaryEntry[]>()
let indexPromise: Promise<WiktionaryIndex | null> | null = null

function dataUrl(file: string): string {
  return `${import.meta.env.BASE_URL}data/dictionary/${file}`
}

async function fetchJson<T>(file: string): Promise<T | null> {
  try {
    const response = await fetch(dataUrl(file))
    if (!response.ok) return null
    return (await response.json()) as T
  } catch {
    return null
  }
}

export function normalizeWiktionaryWord(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('fr')
    .trim()
}

export function loadWiktionaryIndex(): Promise<WiktionaryIndex | null> {
  indexPromise ??= fetchJson<WiktionaryIndex>('index.json')
  return indexPromise
}

async function loadShard(letter: string): Promise<WiktionaryEntry[]> {
  const cached = shards.get(letter)
  if (cached) return cached

  const entries = (await fetchJson<WiktionaryEntry[]>(`${letter}.json`)) ?? []
  shards.set(letter, entries)
  return entries
}

function matches(entry: WiktionaryEntry, query: string): 'start' | 'contains' | null {
  const values = [entry.normalized, ...entry.forms.map(normalizeWiktionaryWord)]
  if (values.some((value) => value.startsWith(query))) return 'start'
  if (values.some((value) => value.includes(query))) return 'contains'
  return null
}

export async function searchWiktionary(
  query: string,
  limit = 20,
): Promise<WiktionaryEntry[]> {
  const normalized = normalizeWiktionaryWord(query)
  if (!normalized) return []

  const index = await loadWiktionaryIndex()
  if (!index) return []

  const letter = /^[a-z]$/.test(normalized[0] ?? '') ? normalized[0] : '#'
  if (!index.letters.includes(letter)) return []

  const entries = await loadShard(letter)
  const ranked = entries
    .map((entry) => ({ entry, match: matches(entry, normalized) }))
    .filter((item): item is { entry: WiktionaryEntry; match: 'start' | 'contains' } =>
      item.match !== null,
    )
    .sort((left, right) => {
      if (left.match !== right.match) return left.match === 'start' ? -1 : 1
      const leftLength = left.entry.normalized.length
      const rightLength = right.entry.normalized.length
      if (leftLength !== rightLength) return leftLength - rightLength
      return left.entry.normalized.localeCompare(right.entry.normalized, 'fr')
    })

  return ranked.slice(0, limit).map((item) => item.entry)
}

export async function suggestWiktionary(query: string, limit = 8): Promise<string[]> {
  const results = await searchWiktionary(query, limit * 2)
  const words = [...new Set(results.map((entry) => entry.word))]
  return words.slice(0, limit)
}

export async function loadWiktionarySlang(): Promise<WiktionaryEntry[]> {
  return (await fetchJson<WiktionaryEntry[]>('slang.json')) ?? []
}
