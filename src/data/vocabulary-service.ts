import type { PartOfSpeech, Register, VocabularyItem, VocabularyLevel, Level } from '../domain/vocabulary'
import { LEVELS, UNLEVELED_LEVEL } from '../domain/vocabulary'
import type { DictionaryEntryRow, WiktionaryEntry } from '../domain/wiktionary'
import { db } from './db'
import { loadDictionaryLevels } from './dictionary-store'

export interface GetWordsOptions {
  level?: Level | 'ALL'
  excludeIds?: Iterable<string>
}

export interface LevelCounts {
  A1: number
  A2: number
  B1: number
  B2: number
  C1: number
  C2: number
}

function isCefrLevel(value: unknown): value is Level {
  return typeof value === 'string' && (LEVELS as readonly string[]).includes(value)
}

function registerFor(entry: WiktionaryEntry): Register {
  const tags = entry.tags.map((tag) => tag.toLocaleLowerCase('pt-BR'))
  if (tags.some((tag) => ['argot', 'familiar', 'slang'].includes(tag))) return 'slang'
  if (tags.some((tag) => ['informal', 'colloquial'].includes(tag))) return 'informal'
  return 'neutral'
}

function articleFor(
  partOfSpeech: PartOfSpeech,
  gender: 'masculine' | 'feminine' | undefined,
  word: string,
): string | undefined {
  if (partOfSpeech !== 'NOUN' || !gender) return undefined
  const first = word.trim().charAt(0).toLocaleLowerCase('fr')
  if (/[aeiouyàâäéèêëîïôöùûüh]/.test(first)) return "l'"
  return gender === 'feminine' ? 'la' : 'le'
}

function translationsFor(entry: WiktionaryEntry): string[] {
  const values =
    entry.translations.length > 0
      ? entry.translations
      : entry.translation
        ? [entry.translation]
        : []
  return values.map((value) => value.trim()).filter((value) => value !== '')
}

function resolveLevel(entry: DictionaryEntryRow, index: Record<string, Level>): VocabularyLevel {
  if (isCefrLevel(entry.level)) return entry.level
  const indexed = index[entry.id]
  return isCefrLevel(indexed) ? indexed : UNLEVELED_LEVEL
}

function surfaceKey(item: VocabularyItem): string {
  const article = item.article
    ? `${item.article}${item.article.endsWith("'") ? '' : ' '}`
    : ''
  return `${article}${item.lemma}`.toLocaleLowerCase('fr')
}

export function toVocabularyItem(
  entry: WiktionaryEntry,
  level: VocabularyLevel = UNLEVELED_LEVEL,
): VocabularyItem {
  const gender =
    entry.gender === 'masculine' || entry.gender === 'feminine' ? entry.gender : undefined
  const partOfSpeech: PartOfSpeech = entry.partOfSpeech

  return {
    id: entry.id,
    language: 'fr',
    lemma: entry.word,
    partOfSpeech,
    ...(articleFor(partOfSpeech, gender, entry.word)
      ? { article: articleFor(partOfSpeech, gender, entry.word) }
      : {}),
    ...(gender ? { gender } : {}),
    ...(entry.ipa ? { ipa: entry.ipa } : {}),
    translations: translationsFor(entry),
    ...(entry.example ? { example: entry.example } : {}),
    ...(entry.exampleTranslation ? { exampleTranslation: entry.exampleTranslation } : {}),
    register: registerFor(entry),
    level,
    theme: entry.categories?.[0] ?? 'dicionário',
    source: 'wiktionary',
  }
}

async function getWords({ level = 'ALL', excludeIds }: GetWordsOptions = {}): Promise<VocabularyItem[]> {
  const levels = await loadDictionaryLevels()
  const excluded = new Set(excludeIds ?? [])

  let rows: DictionaryEntryRow[]
  if (level === 'ALL') {
    rows = await db.dictionaryEntries.toArray()
  } else {
    const byId = new Map<string, DictionaryEntryRow>()
    const indexed = await db.dictionaryEntries.where('level').equals(level).toArray()
    for (const row of indexed) byId.set(row.id, row)

    const mapIds = Object.entries(levels)
      .filter(([, value]) => value === level)
      .map(([id]) => id)
      .filter((id) => !byId.has(id))
    if (mapIds.length > 0) {
      const extras = await db.dictionaryEntries.bulkGet(mapIds)
      extras.forEach((row, position) => {
        if (row) byId.set(mapIds[position], row)
      })
    }
    rows = [...byId.values()]
  }

  const words: VocabularyItem[] = []
  const surfaces = new Set<string>()
  for (const row of rows) {
    if (excluded.has(row.id)) continue
    const item = toVocabularyItem(row, resolveLevel(row, levels))
    if (item.translations.length === 0) continue
    const key = surfaceKey(item)
    if (surfaces.has(key)) continue
    surfaces.add(key)
    words.push(item)
  }
  return words
}

async function countByLevel(): Promise<LevelCounts> {
  const levels = await loadDictionaryLevels()
  const counts: LevelCounts = { A1: 0, A2: 0, B1: 0, B2: 0, C1: 0, C2: 0 }

  for (const level of LEVELS) {
    const ids = new Set(await db.dictionaryEntries.where('level').equals(level).primaryKeys())
    const mappedIds = Object.entries(levels)
      .filter(([, value]) => value === level)
      .map(([id]) => id)
    const missing = mappedIds.filter((id) => !ids.has(id))
    if (missing.length > 0) {
      const rows = await db.dictionaryEntries.bulkGet(missing)
      rows.forEach((row, position) => {
        if (row) ids.add(missing[position])
      })
    }
    counts[level] = ids.size
  }

  return counts
}

async function getWordById(id: string): Promise<VocabularyItem | null> {
  const row = await db.dictionaryEntries.get(id)
  if (!row) return null
  const levels = await loadDictionaryLevels()
  const item = toVocabularyItem(row, resolveLevel(row, levels))
  return item.translations.length > 0 ? item : null
}

export const vocabularyService = { getWords, countByLevel, getWordById }
