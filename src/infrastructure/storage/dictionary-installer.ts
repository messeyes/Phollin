import type { DictionaryManifest } from '../../domain/wiktionary'
import type { LanguageCode } from '../../domain/language/config'
import { db } from './db'
import {
  LEVELS_KEY,
  SLANG_KEY,
  STAGING_KEY,
  STAGING_SLANG_KEY,
  deleteRowsForLanguage,
  getMeta,
  metaKey,
  fetchChunkEntries,
  fetchLevels,
  fetchSlang,
  readProgressRecord,
  saveInstallation,
  saveStaging,
  toRow,
} from './dictionary-support'
import { updateInstallState } from './dictionary-install-state'

interface DictionaryInstallation {
  version: string
  chunks: string[]
  count: number
  bytes: number
  complete: boolean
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

export async function installFresh(
  language: LanguageCode,
  manifest: DictionaryManifest,
  installation: DictionaryInstallation | null,
  totalBytes: number,
  onProgress?: (completed: number, total: number, bytes: number, totalBytes: number) => void,
): Promise<void> {
  const levels = await fetchLevels(language)
  const resumable =
    installation && !installation.complete && installation.version === manifest.version
      ? installation
      : null

  if (!resumable) {
    await db.transaction('rw', db.dictionaryEntries, db.dictionaryMeta, async () => {
      await deleteRowsForLanguage('dictionaryEntries', language)
      await db.dictionaryMeta.delete(metaKey(language, SLANG_KEY))
      await saveInstallation(language, {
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
    updateInstallState(language, {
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

    const entries = await fetchChunkEntries(chunk, language)
    const rows = entries.map((entry) => toRow(entry, levels[entry.id], language))
    completed.add(chunk.file)
    count += rows.length
    downloaded += chunk.bytes

    await db.transaction('rw', db.dictionaryEntries, db.dictionaryMeta, async () => {
      await db.dictionaryEntries.bulkPut(rows)
      await saveInstallation(language, {
        version: manifest.version,
        chunks: [...completed],
        count,
        bytes: downloaded,
        complete: false,
      })
    })

    updateInstallState(language, {
      phase: 'downloading',
      downloaded,
      completedChunks: completed.size,
      totalChunks,
      version: manifest.version,
    })
    progressCallback(onProgress, completed.size, totalChunks, downloaded, totalBytes)
  }

  const slang = await fetchSlang(language)
  await db.transaction('rw', db.dictionaryMeta, async () => {
    await db.dictionaryMeta.put({ key: metaKey(language, SLANG_KEY), value: slang })
    await db.dictionaryMeta.put({ key: metaKey(language, LEVELS_KEY), value: levels })
    await saveInstallation(language, {
      version: manifest.version,
      chunks: [...completed],
      count: manifest.count,
      bytes: totalBytes,
      complete: true,
    })
  })
}

export async function installUpdate(
  language: LanguageCode,
  manifest: DictionaryManifest,
  totalBytes: number,
  onProgress?: (completed: number, total: number, bytes: number, totalBytes: number) => void,
): Promise<void> {
  const levels = await fetchLevels(language)
  const stagingRow = await getMeta(language, STAGING_KEY)
  const existing = readProgressRecord(stagingRow?.value)
  const resumable = existing && existing.version === manifest.version ? existing : null

  if (!resumable) {
    await db.transaction('rw', db.dictionaryStageEntries, db.dictionaryMeta, async () => {
      await deleteRowsForLanguage('dictionaryStageEntries', language)
      await db.dictionaryMeta.delete(metaKey(language, STAGING_KEY))
      await db.dictionaryMeta.delete(metaKey(language, STAGING_SLANG_KEY))
    })
  }

  const completed = new Set(resumable?.chunks ?? [])
  let count = resumable?.count ?? 0
  let downloaded = resumable?.bytes ?? 0
  const totalChunks = manifest.chunks.length

  if (resumable) {
    updateInstallState(language, {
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

    const entries = await fetchChunkEntries(chunk, language)
    const rows = entries.map((entry) => toRow(entry, levels[entry.id], language))
    completed.add(chunk.file)
    count += rows.length
    downloaded += chunk.bytes

    await db.transaction('rw', db.dictionaryStageEntries, db.dictionaryMeta, async () => {
      await db.dictionaryStageEntries.bulkPut(rows)
      await saveStaging(language, {
        version: manifest.version,
        chunks: [...completed],
        count,
        bytes: downloaded,
      })
    })

    updateInstallState(language, {
      phase: 'downloading',
      downloaded,
      completedChunks: completed.size,
      totalChunks,
      version: manifest.version,
      updating: true,
    })
    progressCallback(onProgress, completed.size, totalChunks, downloaded, totalBytes)
  }

  const slang = await fetchSlang(language)

  await db.transaction(
    'rw',
    db.dictionaryEntries,
    db.dictionaryStageEntries,
    db.dictionaryMeta,
    async () => {
      await deleteRowsForLanguage('dictionaryEntries', language)

      const staged = (await db.dictionaryStageEntries.toArray()).filter(
        (row) => (row.language ?? 'fr') === language,
      )
      if (staged.length > 0) await db.dictionaryEntries.bulkPut(staged)

      await deleteRowsForLanguage('dictionaryStageEntries', language)
      await db.dictionaryMeta.delete(metaKey(language, STAGING_KEY))
      await db.dictionaryMeta.delete(metaKey(language, STAGING_SLANG_KEY))
      await db.dictionaryMeta.put({ key: metaKey(language, SLANG_KEY), value: slang })
      await db.dictionaryMeta.put({ key: metaKey(language, LEVELS_KEY), value: levels })
      await saveInstallation(language, {
        version: manifest.version,
        chunks: [...completed],
        count: manifest.count,
        bytes: totalBytes,
        complete: true,
      })
    },
  )
}

