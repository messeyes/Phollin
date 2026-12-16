import type { SlangEntry } from '../domain/slang'
import { db } from './db'

export async function loadSlangEntries(): Promise<SlangEntry[]> {
  return db.slangEntries.toArray()
}

export async function saveSlangEntry(entry: SlangEntry): Promise<void> {
  await db.slangEntries.put(entry)
}

export async function removeSlangEntry(id: string): Promise<void> {
  await db.slangEntries.delete(id)
}

export function newSlangEntry(): SlangEntry {
  return { id: `slang:${crypto.randomUUID()}`, expression: '', meaning: '', example: '' }
}
