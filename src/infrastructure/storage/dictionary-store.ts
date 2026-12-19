import type { DictionaryManifest } from '../../domain/wiktionary'
import type { WiktionaryEntry } from '../../domain/wiktionary'
import type { LanguageCode } from '../../domain/language/config'
import type { DictionaryInstallState, DictionaryInstallStatus } from '../../domain/dictionary/package'
import { db } from './db'
import {
  INSTALLATION_KEY,
  LEVELS_KEY,
  SLANG_KEY,
  STAGING_KEY,
  STAGING_SLANG_KEY,
  deleteRowsForLanguage,
  fetchManifest,
  getMeta,
  metaKey,
  readInstallation,
  requestPersistentStorage,
} from './dictionary-support'
import {
  errorKind,
  initialState,
  updateInstallState,
} from './dictionary-install-state'
import { installFresh, installUpdate } from './dictionary-installer'

export { getDictionaryInstallState, subscribeDictionaryInstall } from './dictionary-install-state'
export { loadDictionaryLevels } from './dictionary-support'

export async function loadDictionarySlangEntries(
  language: LanguageCode = 'fr',
): Promise<WiktionaryEntry[]> {
  const row = await getMeta(language, SLANG_KEY)
  return Array.isArray(row?.value) ? (row.value as WiktionaryEntry[]) : []
}

export async function loadDictionaryInstallStatus(
  language: LanguageCode = 'fr',
): Promise<DictionaryInstallStatus> {
  const row = await getMeta(language, INSTALLATION_KEY)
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
  language: LanguageCode = 'fr',
): Promise<void> {
  updateInstallState(language, {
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
    const status = await loadDictionaryInstallStatus(language)
    let manifest: DictionaryManifest

    try {
      manifest = await fetchManifest(language)
    } catch (error) {
      if (status.installed) {
        updateInstallState(language, {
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
      updateInstallState(language, {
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
    updateInstallState(language, {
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
      await installUpdate(language, manifest, totalBytes, onProgress)
    } else {
      const row = await getMeta(language, INSTALLATION_KEY)
      await installFresh(language, manifest, readInstallation(row?.value), totalBytes, onProgress)
    }

    updateInstallState(language, {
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
    updateInstallState(language, { phase: 'error', error: errorKind(error) })
    throw error
  }
}

const activeInstalls = new Map<LanguageCode, Promise<void>>()

export function startDictionaryInstall(language: LanguageCode = 'fr'): Promise<void> {
  const existing = activeInstalls.get(language)
  if (existing) return existing
  const active = installDictionary(undefined, language)
    .then(() => {})
    .catch((error: unknown) => {
      const detail = error as Error & { status?: number; url?: string; contentType?: string; size?: number }
      console.error('Instalação do dicionário falhou:', {
        language,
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
      activeInstalls.delete(language)
    })
  activeInstalls.set(language, active)
  return active
}

export async function removeDictionary(language: LanguageCode = 'fr'): Promise<void> {
  await db.transaction('rw', db.dictionaryEntries, db.dictionaryMeta, async () => {
    await deleteRowsForLanguage('dictionaryEntries', language)
    await db.dictionaryMeta.delete(metaKey(language, INSTALLATION_KEY))
    await db.dictionaryMeta.delete(metaKey(language, STAGING_KEY))
    await db.dictionaryMeta.delete(metaKey(language, STAGING_SLANG_KEY))
    await db.dictionaryMeta.delete(metaKey(language, SLANG_KEY))
    await db.dictionaryMeta.delete(metaKey(language, LEVELS_KEY))
  })
  updateInstallState(language, { ...initialState })
}

export async function estimateDictionarySize(
  language: LanguageCode = 'fr',
): Promise<number> {
  const manifest = await fetchManifest(language)
  return manifest.chunks.reduce((total, chunk) => total + chunk.bytes, 0)
}

export type { DictionaryInstallState, DictionaryInstallStatus }
