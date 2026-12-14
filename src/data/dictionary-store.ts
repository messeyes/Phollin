import { normalizeWiktionaryWord } from '../dictionary/wiktionary'
import type {
  DictionaryEntryRow,
  DictionaryKeyRow,
  DictionaryManifest,
  WiktionaryEntry,
} from '../domain/wiktionary'
import { db } from './db'

const INSTALLATION_KEY = 'dictionaryInstallation'
const SLANG_KEY = 'dictionarySlang'

interface DictionaryInstallation {
  version: string
  chunks: string[]
  count: number
  bytes: number
  complete: boolean
}

export interface DictionaryInstallStatus {
  installed: boolean
  version: string | null
  count: number
  bytes: number
  chunks: string[]
}

function dataUrl(file: string): string {
  return `${import.meta.env.BASE_URL}data/dictionary/${file}`
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function readInstallation(value: unknown): DictionaryInstallation | null {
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

async function fetchManifest(): Promise<DictionaryManifest> {
  const response = await fetch(dataUrl('manifest.json'))
  if (!response.ok) throw new Error('Não foi possível ler o manifesto do dicionário.')

  const raw = (await response.json()) as Record<string, unknown>
  if (
    typeof raw.version !== 'string' ||
    typeof raw.count !== 'number' ||
    !Array.isArray(raw.chunks) ||
    !raw.chunks.every((chunk) => {
      if (typeof chunk !== 'object' || chunk === null) return false
      const value = chunk as Record<string, unknown>
      return (
        typeof value.file === 'string' &&
        typeof value.count === 'number' &&
        typeof value.bytes === 'number' &&
        typeof value.sha256 === 'string'
      )
    })
  ) {
    throw new Error('Manifesto do dicionário inválido.')
  }

  return raw as unknown as DictionaryManifest
}

async function sha256(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer)
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

function toRow(entry: WiktionaryEntry): DictionaryEntryRow {
  const keys = new Set<string>()
  const add = (value: string) => {
    const normalized = normalizeWiktionaryWord(value)
    if (normalized) keys.add(normalized)
  }

  add(entry.word)
  entry.forms.forEach(add)
  entry.translations.forEach(add)

  return { ...entry, searchKeys: [...keys] }
}

function toKeyRows(rows: DictionaryEntryRow[]): DictionaryKeyRow[] {
  const seen = new Set<string>()
  const result: DictionaryKeyRow[] = []
  for (const row of rows) {
    for (const key of row.searchKeys) {
      const composite = `${key}\u0000${row.id}`
      if (seen.has(composite)) continue
      seen.add(composite)
      result.push({ key, entryId: row.id })
    }
  }
  return result
}

async function saveInstallation(installation: DictionaryInstallation): Promise<void> {
  await db.dictionaryMeta.put({ key: INSTALLATION_KEY, value: installation })
}

export async function loadDictionarySlangEntries(): Promise<WiktionaryEntry[]> {
  const row = await db.dictionaryMeta.get(SLANG_KEY)
  return Array.isArray(row?.value) ? (row.value as WiktionaryEntry[]) : []
}

export async function loadDictionaryInstallStatus(): Promise<DictionaryInstallStatus> {
  const row = await db.dictionaryMeta.get(INSTALLATION_KEY)
  const installation = readInstallation(row?.value)
  return {
    installed: installation?.complete ?? false,
    version: installation?.version ?? null,
    count: installation?.count ?? 0,
    bytes: installation?.bytes ?? 0,
    chunks: installation?.chunks ?? [],
  }
}

export async function installDictionary(
  onProgress?: (completed: number, total: number) => void,
): Promise<void> {
  const manifest = await fetchManifest()
  const status = await loadDictionaryInstallStatus()
  const installation: DictionaryInstallation =
    status.installed && status.version === manifest.version
      ? {
          version: manifest.version,
          chunks: status.chunks,
          count: status.count,
          bytes: status.bytes,
          complete: true,
        }
      : {
          version: manifest.version,
          chunks: [],
          count: 0,
          bytes: 0,
          complete: false,
        }

  if (!status.installed || status.version !== manifest.version) {
    await db.transaction(
      'rw',
      db.dictionaryEntries,
      db.dictionaryIndex,
      db.dictionaryMeta,
      async () => {
        await db.dictionaryEntries.clear()
        await db.dictionaryIndex.clear()
        await db.dictionaryMeta.delete(SLANG_KEY)
        await saveInstallation(installation)
      },
    )
  }

  const completed = new Set(installation.chunks)
  for (const chunk of manifest.chunks) {
    if (completed.has(chunk.file)) continue

    const response = await fetch(dataUrl(chunk.file))
    if (!response.ok) throw new Error(`Não foi possível baixar ${chunk.file}.`)

    const buffer = await response.arrayBuffer()
    if ((await sha256(buffer)) !== chunk.sha256) {
      throw new Error(`Hash de ${chunk.file} não confere.`)
    }

    const entries = JSON.parse(new TextDecoder().decode(buffer)) as WiktionaryEntry[]
    const rows = entries.map(toRow)
    completed.add(chunk.file)

    await db.transaction(
      'rw',
      db.dictionaryEntries,
      db.dictionaryIndex,
      db.dictionaryMeta,
      async () => {
        await db.dictionaryEntries.bulkPut(rows)
        await db.dictionaryIndex.bulkPut(toKeyRows(rows))
        await saveInstallation({
          version: manifest.version,
          chunks: [...completed],
          count: await db.dictionaryEntries.count(),
          bytes: 0,
          complete: false,
        })
      },
    )

    onProgress?.(completed.size, manifest.chunks.length)
  }

  const slangResponse = await fetch(dataUrl('slang.json'))
  if (!slangResponse.ok) throw new Error('Não foi possível baixar as gírias.')
  const slang = (await slangResponse.json()) as WiktionaryEntry[]

  await db.transaction('rw', db.dictionaryMeta, async () => {
    await db.dictionaryMeta.put({ key: SLANG_KEY, value: slang })
    await saveInstallation({
      version: manifest.version,
      chunks: [...completed],
      count: manifest.count,
      bytes: manifest.chunks.reduce((total, chunk) => total + chunk.bytes, 0),
      complete: true,
    })
  })
}
