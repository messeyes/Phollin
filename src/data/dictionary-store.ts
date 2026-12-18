import { normalizeWiktionaryWord } from '../dictionary/wiktionary'
import { LEVELS, type Level } from '../domain/vocabulary'
import type {
  DictionaryEntryRow,
  DictionaryManifest,
  WiktionaryEntry,
} from '../domain/wiktionary'
import { db } from './db'

const INSTALLATION_KEY = 'dictionaryInstallation'
const STAGING_KEY = 'dictionaryStaging'
const STAGING_SLANG_KEY = 'dictionaryStagingSlang'
const SLANG_KEY = 'dictionarySlang'
const LEVELS_KEY = 'dictionaryLevels'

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

export interface DictionaryInstallStatus {
  installed: boolean
  version: string | null
  count: number
  bytes: number
  chunks: string[]
}

export type DictionaryInstallErrorKind =
  | 'network'
  | 'quota'
  | 'invalid'
  | 'hash'
  | 'notfound'
export type DictionaryInstallPhase = 'idle' | 'checking' | 'downloading' | 'complete' | 'error'

export interface DictionaryInstallState {
  phase: DictionaryInstallPhase
  downloaded: number
  total: number
  completedChunks: number
  totalChunks: number
  version: string | null
  updating: boolean
  error: DictionaryInstallErrorKind | null
}

class DictionaryInstallFailure extends Error {
  kind: DictionaryInstallErrorKind

  constructor(kind: DictionaryInstallErrorKind, message: string) {
    super(message)
    this.kind = kind
  }
}

let installState: DictionaryInstallState = {
  phase: 'idle',
  downloaded: 0,
  total: 0,
  completedChunks: 0,
  totalChunks: 0,
  version: null,
  updating: false,
  error: null,
}

const installListeners = new Set<() => void>()

function updateInstallState(patch: Partial<DictionaryInstallState>): void {
  installState = { ...installState, ...patch }
  for (const listener of installListeners) listener()
}

export function subscribeDictionaryInstall(listener: () => void): () => void {
  installListeners.add(listener)
  return () => {
    installListeners.delete(listener)
  }
}

export function getDictionaryInstallState(): DictionaryInstallState {
  return installState
}

function errorKind(error: unknown): DictionaryInstallErrorKind {
  if (error instanceof DictionaryInstallFailure) return error.kind
  const name = typeof error === 'object' && error !== null && 'name' in error ? String(error.name) : ''
  const message = error instanceof Error ? error.message : String(error)
  if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || /quota/i.test(message)) {
    return 'quota'
  }
  if (/not found|404|não encontrado|arquivo não/i.test(message)) {
    return 'notfound'
  }
  if (/hash/i.test(message)) {
    return 'hash'
  }
  if (error instanceof TypeError || /fetch|network|conexão|baixar/i.test(message)) {
    return 'network'
  }
  return 'invalid'
}

function logFailure(context: string, error: unknown, response?: Response): void {
  const detail: Record<string, unknown> = { context }
  if (response) {
    detail.status = response.status
    detail.statusText = response.statusText
    detail.url = response.url
    detail.contentType = response.headers.get('content-type')
    detail.size = response.headers.get('content-length')
  }
  if (error instanceof Error) {
    detail.message = error.message
    detail.stack = error.stack
  } else {
    detail.message = String(error)
  }
  console.error('Falha no download do dicionário:', JSON.stringify(detail, null, 2))
}

function dataUrl(file: string): string {
  return `${import.meta.env.BASE_URL}data/dictionary/${encodeURIComponent(file)}`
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

function readProgressRecord(value: unknown): DictionaryProgressRecord | null {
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

async function fetchManifest(): Promise<DictionaryManifest> {
  let response: Response
  try {
    response = await fetch(dataUrl('manifest.json'))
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

async function sha256(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer)
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

function readLevels(value: unknown): Record<string, Level> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {}
  const levels: Record<string, Level> = {}
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (typeof raw === 'string' && (LEVELS as readonly string[]).includes(raw)) {
      levels[key] = raw as Level
    }
  }
  return levels
}

async function fetchLevels(): Promise<Record<string, Level>> {
  try {
    const response = await fetch(dataUrl('levels.json'))
    if (!response.ok) return {}
    return readLevels(await response.json())
  } catch {
    return {}
  }
}

export async function loadDictionaryLevels(): Promise<Record<string, Level>> {
  const row = await db.dictionaryMeta.get(LEVELS_KEY)
  const saved = readLevels(row?.value)
  if (Object.keys(saved).length > 0) return saved

  const fetched = await fetchLevels()
  if (Object.keys(fetched).length > 0) {
    await db.dictionaryMeta.put({ key: LEVELS_KEY, value: fetched })
  }
  return fetched
}

function toRow(entry: WiktionaryEntry, level?: Level): DictionaryEntryRow {
  const keys = new Set<string>()
  const add = (value: string) => {
    const normalized = normalizeWiktionaryWord(value)
    if (normalized) keys.add(normalized)
  }

  add(entry.word)
  entry.forms.forEach(add)
  entry.translations.forEach(add)

  const resolvedLevel = entry.level ?? level
  return {
    ...entry,
    ...(resolvedLevel ? { level: resolvedLevel } : {}),
    searchKeys: [...keys],
  }
}

async function saveInstallation(installation: DictionaryInstallation): Promise<void> {
  await db.dictionaryMeta.put({ key: INSTALLATION_KEY, value: installation })
}

async function saveStaging(progress: DictionaryProgressRecord): Promise<void> {
  await db.dictionaryMeta.put({ key: STAGING_KEY, value: progress })
}

async function requestPersistentStorage(): Promise<void> {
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

async function fetchChunkEntries(chunk: DictionaryManifest['chunks'][number]): Promise<WiktionaryEntry[]> {
  let response: Response
  try {
    response = await fetch(dataUrl(chunk.file))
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

async function fetchSlang(): Promise<WiktionaryEntry[]> {
  let response: Response
  try {
    response = await fetch(dataUrl('slang.json'))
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

function progressCallback(
  onProgress: ((completed: number, total: number, bytes: number, totalBytes: number) => void) | undefined,
  completed: number,
  total: number,
  bytes: number,
  totalBytes: number,
): void {
  onProgress?.(completed, total, bytes, totalBytes)
}

async function installFresh(
  manifest: DictionaryManifest,
  installation: DictionaryInstallation | null,
  totalBytes: number,
  onProgress?: (completed: number, total: number, bytes: number, totalBytes: number) => void,
): Promise<void> {
  const levels = await fetchLevels()
  const resumable =
    installation && !installation.complete && installation.version === manifest.version
      ? installation
      : null

  if (!resumable) {
    await db.transaction('rw', db.dictionaryEntries, db.dictionaryMeta, async () => {
      await db.dictionaryEntries.clear()
      await db.dictionaryMeta.delete(SLANG_KEY)
      await saveInstallation({
        version: manifest.version,
        chunks: [],
        count: 0,
        bytes: 0,
        complete: false,
      })
    })
  }

  const completed = new Set(resumable?.chunks ?? [])
  let count = resumable?.count ?? 0
  let downloaded = resumable?.bytes ?? 0
  const totalChunks = manifest.chunks.length

  if (resumable) {
    updateInstallState({
      phase: 'downloading',
      downloaded,
      completedChunks: completed.size,
      totalChunks,
      version: manifest.version,
      updating: false,
    })
  }

  for (const chunk of manifest.chunks) {
    if (completed.has(chunk.file)) continue

    const entries = await fetchChunkEntries(chunk)
    const rows = entries.map((entry) => toRow(entry, levels[entry.id]))
    completed.add(chunk.file)
    count += rows.length
    downloaded += chunk.bytes

    await db.transaction('rw', db.dictionaryEntries, db.dictionaryMeta, async () => {
      await db.dictionaryEntries.bulkPut(rows)
      await saveInstallation({
        version: manifest.version,
        chunks: [...completed],
        count,
        bytes: downloaded,
        complete: false,
      })
    })

    updateInstallState({
      phase: 'downloading',
      downloaded,
      completedChunks: completed.size,
      totalChunks,
      version: manifest.version,
    })
    progressCallback(onProgress, completed.size, totalChunks, downloaded, totalBytes)
  }

  const slang = await fetchSlang()
  await db.transaction('rw', db.dictionaryMeta, async () => {
    await db.dictionaryMeta.put({ key: SLANG_KEY, value: slang })
    await db.dictionaryMeta.put({ key: LEVELS_KEY, value: levels })
    await saveInstallation({
      version: manifest.version,
      chunks: [...completed],
      count: manifest.count,
      bytes: totalBytes,
      complete: true,
    })
  })
}

async function installUpdate(
  manifest: DictionaryManifest,
  totalBytes: number,
  onProgress?: (completed: number, total: number, bytes: number, totalBytes: number) => void,
): Promise<void> {
  const levels = await fetchLevels()
  const stagingRow = await db.dictionaryMeta.get(STAGING_KEY)
  const existing = readProgressRecord(stagingRow?.value)
  const resumable = existing && existing.version === manifest.version ? existing : null

  if (!resumable) {
    await db.transaction('rw', db.dictionaryStageEntries, db.dictionaryMeta, async () => {
      await db.dictionaryStageEntries.clear()
      await db.dictionaryMeta.delete(STAGING_KEY)
      await db.dictionaryMeta.delete(STAGING_SLANG_KEY)
    })
  }

  const completed = new Set(resumable?.chunks ?? [])
  let count = resumable?.count ?? 0
  let downloaded = resumable?.bytes ?? 0
  const totalChunks = manifest.chunks.length

  if (resumable) {
    updateInstallState({
      phase: 'downloading',
      downloaded,
      completedChunks: completed.size,
      totalChunks,
      version: manifest.version,
      updating: true,
    })
  }

  for (const chunk of manifest.chunks) {
    if (completed.has(chunk.file)) continue

    const entries = await fetchChunkEntries(chunk)
    const rows = entries.map((entry) => toRow(entry, levels[entry.id]))
    completed.add(chunk.file)
    count += rows.length
    downloaded += chunk.bytes

    await db.transaction('rw', db.dictionaryStageEntries, db.dictionaryMeta, async () => {
      await db.dictionaryStageEntries.bulkPut(rows)
      await saveStaging({
        version: manifest.version,
        chunks: [...completed],
        count,
        bytes: downloaded,
      })
    })

    updateInstallState({
      phase: 'downloading',
      downloaded,
      completedChunks: completed.size,
      totalChunks,
      version: manifest.version,
      updating: true,
    })
    progressCallback(onProgress, completed.size, totalChunks, downloaded, totalBytes)
  }

  const slang = await fetchSlang()

  await db.transaction(
    'rw',
    db.dictionaryEntries,
    db.dictionaryStageEntries,
    db.dictionaryMeta,
    async () => {
      await db.dictionaryEntries.clear()

      let lastKey: string | null = null
      while (true) {
        const batch: DictionaryEntryRow[] =
          lastKey === null
            ? await db.dictionaryStageEntries.orderBy(':id').limit(500).toArray()
            : await db.dictionaryStageEntries.where(':id').above(lastKey).limit(500).toArray()
        if (batch.length === 0) break
        await db.dictionaryEntries.bulkPut(batch)
        lastKey = batch[batch.length - 1].id
      }

      await db.dictionaryStageEntries.clear()
      await db.dictionaryMeta.delete(STAGING_KEY)
      await db.dictionaryMeta.delete(STAGING_SLANG_KEY)
      await db.dictionaryMeta.put({ key: SLANG_KEY, value: slang })
      await db.dictionaryMeta.put({ key: LEVELS_KEY, value: levels })
      await saveInstallation({
        version: manifest.version,
        chunks: [...completed],
        count: manifest.count,
        bytes: totalBytes,
        complete: true,
      })
    },
  )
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
  onProgress?: (completed: number, total: number, bytes: number, totalBytes: number) => void,
): Promise<void> {
  updateInstallState({
    phase: 'checking',
    downloaded: 0,
    total: 0,
    completedChunks: 0,
    totalChunks: 0,
    version: null,
    updating: false,
    error: null,
  })

  try {
    await requestPersistentStorage()
    const status = await loadDictionaryInstallStatus()
    let manifest: DictionaryManifest

    try {
      manifest = await fetchManifest()
    } catch (error) {
      if (status.installed) {
        updateInstallState({
          phase: 'complete',
          downloaded: status.bytes,
          total: status.bytes,
          completedChunks: status.chunks.length,
          totalChunks: status.chunks.length,
          version: status.version,
        })
        return
      }
      throw error
    }

    const totalBytes = manifest.chunks.reduce((total, chunk) => total + chunk.bytes, 0)
    const totalChunks = manifest.chunks.length

    if (status.installed && status.version === manifest.version) {
      updateInstallState({
        phase: 'complete',
        downloaded: totalBytes,
        total: totalBytes,
        completedChunks: totalChunks,
        totalChunks,
        version: manifest.version,
        updating: false,
        error: null,
      })
      return
    }

    const updating = status.installed
    updateInstallState({
      phase: 'downloading',
      downloaded: 0,
      total: totalBytes,
      completedChunks: 0,
      totalChunks,
      version: manifest.version,
      updating,
      error: null,
    })

    if (updating) {
      await installUpdate(manifest, totalBytes, onProgress)
    } else {
      const row = await db.dictionaryMeta.get(INSTALLATION_KEY)
      await installFresh(manifest, readInstallation(row?.value), totalBytes, onProgress)
    }

    updateInstallState({
      phase: 'complete',
      downloaded: totalBytes,
      total: totalBytes,
      completedChunks: totalChunks,
      totalChunks,
      version: manifest.version,
      updating: false,
      error: null,
    })
  } catch (error) {
    const detail = error as Error & { status?: number; url?: string; contentType?: string; size?: number }
    console.error('dictionary install failed:', {
      message: detail?.message ?? String(error),
      kind: errorKind(error),
      status: detail?.status ?? null,
      url: detail?.url ?? null,
      contentType: detail?.contentType ?? null,
      size: detail?.size ?? null,
      stack: detail?.stack ?? null,
    })
    updateInstallState({ phase: 'error', error: errorKind(error) })
    throw error
  }
}

let activeInstall: Promise<void> | null = null

export function startDictionaryInstall(): Promise<void> {
  if (activeInstall) return activeInstall
  activeInstall = installDictionary()
    .then(() => {})
    .catch((error: unknown) => {
      const detail = error as Error & { status?: number; url?: string; contentType?: string; size?: number }
      console.error('Instalação do dicionário falhou:', {
        message: detail?.message ?? String(error),
        kind: errorKind(error),
        status: detail?.status ?? null,
        url: detail?.url ?? null,
        contentType: detail?.contentType ?? null,
        size: detail?.size ?? null,
        stack: detail?.stack ?? null,
      })
    })
    .finally(() => {
      activeInstall = null
    })
  return activeInstall
}
