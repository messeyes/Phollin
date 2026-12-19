import type { SlangEntry } from '../../domain/slang'
import { db } from './db'
import type { LanguageCode } from '../../domain/language/config'

export async function loadSlangEntries(
  language: LanguageCode = 'fr',
): Promise<SlangEntry[]> {
  const rows = await db.slangEntries.toArray()
  return rows.filter((row) => (row.language ?? 'fr') === language)
}

export async function saveSlangEntry(entry: SlangEntry): Promise<void> {
  await db.slangEntries.put(entry)
}

export async function removeSlangEntry(id: string): Promise<void> {
  await db.slangEntries.delete(id)
}

export function newSlangEntry(language: LanguageCode = 'fr'): SlangEntry {
  return {
    id: `slang:${language}:${crypto.randomUUID()}`,
    language,
    expression: '',
    meaning: '',
    example: '',
  }
}
