import { normalizeWiktionaryWord } from '../../domain/dictionary/normalize'
import { JLPT_LEVELS, LEVELS, type Level } from '../../domain/vocabulary'
import { languageKey, type LanguageCode } from '../../domain/language/config'
import type { DictionaryEntryRow, DictionaryManifest, WiktionaryEntry } from '../../domain/wiktionary'
import { db } from './db'
import { DictionaryInstallFailure, logFailure } from './dictionary-install-state'

interface DictionaryInstallation {
  version: string
  chunks: string[]
  count: number
  bytes: number
  complete: boolean
}

interface DictionaryProgressRecord {
  version: string
  chunks: string[]
  count: number
  bytes: number
}

export const INSTALLATION_KEY = 'dictionaryInstallation'
export const STAGING_KEY = 'dictionaryStaging'
export const STAGING_SLANG_KEY = 'dictionaryStagingSlang'
export const SLANG_KEY = 'dictionarySlang'
export const LEVELS_KEY = 'dictionaryLevels'

export function dataUrl(file: string, language: LanguageCode = 'fr'): string {
  return `${import.meta.env.BASE_URL}data/dictionary/${language}/${encodeURIComponent(file)}`
}

export function metaKey(language: LanguageCode, key: string): string {
  return languageKey(language, key)
}

export async function getMeta(language: LanguageCode, key: string) {
  const prefixed = await db.dictionaryMeta.get(metaKey(language, key))
  if (prefixed) return prefixed
  if (language === 'fr') return db.dictionaryMeta.get(key)
  return undefined
}

export function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

export function readInstallation(value: unknown): DictionaryInstallation | null {
  if (typeof value !== 'object' || value === null) return null
  const record = value as Record<string, unknown>
  if (
    typeof record.version !== 'string' ||
    !isStringArray(record.chunks) ||
    typeof record.count !== 'number' ||
    typeof record.bytes !== 'number' ||
    typeof record.complete !== 'boolean'
  ) {
    return null
  }
  return {
    version: record.version,
    chunks: record.chunks,
    count: record.count,
    bytes: record.bytes,
    complete: record.complete,
  }
}

export function readProgressRecord(value: unknown): DictionaryProgressRecord | null {
  if (typeof value !== 'object' || value === null) return null
  const record = value as Record<string, unknown>
  if (
    typeof record.version !== 'string' ||
    !isStringArray(record.chunks) ||
    typeof record.count !== 'number' ||
    typeof record.bytes !== 'number'
  ) {
    return null
  }
  return {
    version: record.version,
    chunks: record.chunks,
    count: record.count,
    bytes: record.bytes,
  }
}

export async function fetchManifest(language: LanguageCode): Promise<DictionaryManifest> {
  let response: Response
  try {
    response = await fetch(dataUrl('manifest.json', language))
  } catch (error) {
    logFailure('manifest fetch', error)
    throw new DictionaryInstallFailure('network', 'Não foi possível ler o manifesto do dicionário.')
  }
  if (!response.ok) {
    logFailure('manifest response', null, response)
    throw new DictionaryInstallFailure(
      response.status === 404 ? 'notfound' : 'network',
      `Não foi possível ler o manifesto do dicionário (${response.status}).`,
    )
  }

  let raw: Record<string, unknown>
  try {
    raw = (await response.json()) as Record<string, unknown>
  } catch (error) {
    logFailure('manifest json', error, response)
    throw new DictionaryInstallFailure('invalid', 'Manifesto do dicionário inválido.')
  }
  if (
    typeof raw.version !== 'string' ||
    typeof raw.count !== 'number' ||
    !Array.isArray(raw.chunks) ||
    !raw.chunks.every((chunk) => {
      if (typeof chunk !== 'object' || chunk === null) return false
      const item = chunk as Record<string, unknown>
      return (
        typeof item.file === 'string' &&
        typeof item.count === 'number' &&
        typeof item.bytes === 'number' &&
        typeof item.sha256 === 'string'
      )
    })
  ) {
    logFailure('manifest validation', new Error('manifest shape invalid'), response)
    throw new DictionaryInstallFailure('invalid', 'Manifesto do dicionário inválido.')
  }

  return raw as unknown as DictionaryManifest
}

export async function sha256(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer)
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

const VALID_LEVELS = [...LEVELS, ...JLPT_LEVELS]

export function readLevels(value: unknown): Record<string, Level> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {}
  const levels: Record<string, Level> = {}
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (typeof raw === 'string' && VALID_LEVELS.includes(raw as (typeof VALID_LEVELS)[number])) {
      levels[key] = raw as Level
    }
  }
  return levels
}

export async function fetchLevels(language: LanguageCode): Promise<Record<string, Level>> {
  try {
    const response = await fetch(dataUrl('levels.json', language))
    if (!response.ok) return {}
    return readLevels(await response.json())
  } catch {
    return {}
  }
}

export async function loadDictionaryLevels(
  language: LanguageCode = 'fr',
): Promise<Record<string, Level>> {
  const row = await getMeta(language, LEVELS_KEY)
  const saved = readLevels(row?.value)
  if (Object.keys(saved).length > 0) return saved

  const fetched = await fetchLevels(language)
  if (Object.keys(fetched).length > 0) {
    await db.dictionaryMeta.put({ key: metaKey(language, LEVELS_KEY), value: fetched })
  }
  return fetched
}

export function toRow(entry: WiktionaryEntry, level: Level | undefined, language: LanguageCode): DictionaryEntryRow {
  const keys = new Set<string>()
  const add = (value: string | undefined) => {
    if (!value) return
    const normalized = normalizeWiktionaryWord(value, language)
    if (normalized) keys.add(normalized)
  }

  add(entry.word)
  add(entry.reading)
  add(entry.romanization)
  entry.forms.forEach(add)
  entry.translations.forEach(add)
  entry.glossaryEn?.forEach(add)
  entry.glossaryPt?.forEach(add)

  const resolvedLevel = entry.level ?? level
  return {
    ...entry,
    language: entry.language ?? language,
    normalized: normalizeWiktionaryWord(entry.word, language),
    ...(resolvedLevel ? { level: resolvedLevel } : {}),
    searchKeys: [...keys],
  }
}

export async function saveInstallation(
  language: LanguageCode,
  installation: DictionaryInstallation,
): Promise<void> {
  await db.dictionaryMeta.put({ key: metaKey(language, INSTALLATION_KEY), value: installation })
}

export async function saveStaging(
  language: LanguageCode,
  progress: DictionaryProgressRecord,
): Promise<void> {
  await db.dictionaryMeta.put({ key: metaKey(language, STAGING_KEY), value: progress })
}

export async function deleteRowsForLanguage(
  tableName: 'dictionaryEntries' | 'dictionaryStageEntries',
  language: LanguageCode,
): Promise<void> {
  const table = db.table(tableName)
  const rows = (await table.toArray()) as DictionaryEntryRow[]
  const ids = rows
    .filter((row) => (row.language ?? 'fr') === language)
    .map((row) => row.id)
  if (ids.length > 0) await table.bulkDelete(ids)
}

export async function requestPersistentStorage(): Promise<void> {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.storage &&
      typeof navigator.storage.persist === 'function'
    ) {
      await navigator.storage.persist()
    }
  } catch {
    // Persistence is a best-effort request; the dictionary still installs without it.
  }
}

export async function fetchChunkEntries(
  chunk: DictionaryManifest['chunks'][number],
  language: LanguageCode,
): Promise<WiktionaryEntry[]> {
  let response: Response
  try {
    response = await fetch(dataUrl(chunk.file, language))
  } catch (error) {
    logFailure(`chunk fetch ${chunk.file}`, error)
    throw new DictionaryInstallFailure('network', `Não foi possível baixar ${chunk.file}.`)
  }
  if (!response.ok) {
    logFailure(`chunk response ${chunk.file}`, null, response)
    throw new DictionaryInstallFailure(
      response.status === 404 ? 'notfound' : 'network',
      `Não foi possível baixar ${chunk.file} (${response.status}).`,
    )
  }

  const buffer = await response.arrayBuffer()
  const hash = await sha256(buffer)
  if (hash !== chunk.sha256) {
    logFailure(`chunk hash ${chunk.file}`, new Error(`expected ${chunk.sha256} got ${hash}`), response)
    throw new DictionaryInstallFailure('hash', `Hash de ${chunk.file} não confere.`)
  }

  try {
    return JSON.parse(new TextDecoder().decode(buffer)) as WiktionaryEntry[]
  } catch (error) {
    logFailure(`chunk json ${chunk.file}`, error)
    throw new DictionaryInstallFailure('invalid', `Arquivo ${chunk.file} inválido.`)
  }
}

export async function fetchSlang(language: LanguageCode): Promise<WiktionaryEntry[]> {
  let response: Response
  try {
    response = await fetch(dataUrl('slang.json', language))
  } catch (error) {
    logFailure('slang fetch', error)
    throw new DictionaryInstallFailure('network', 'Não foi possível baixar as gírias.')
  }
  if (!response.ok) {
    logFailure('slang response', null, response)
    throw new DictionaryInstallFailure(
      response.status === 404 ? 'notfound' : 'network',
      'Não foi possível baixar as gírias.',
    )
  }
  try {
    return (await response.json()) as WiktionaryEntry[]
  } catch (error) {
    logFailure('slang json', error)
    throw new DictionaryInstallFailure('invalid', 'Arquivo de gírias inválido.')
  }
}

