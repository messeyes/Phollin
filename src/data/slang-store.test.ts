import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import {
  loadSlangEntries,
  newSlangEntry,
  removeSlangEntry,
  saveSlangEntry,
} from './slang-store'

beforeEach(async () => {
  await db.slangEntries.clear()
})

afterAll(async () => {
  await db.delete()
})

describe('gírias do usuário', () => {
  it('começa vazia e salva, edita e apaga expressões', async () => {
    expect(await loadSlangEntries()).toEqual([])

    const entry = { ...newSlangEntry(), expression: 'ça marche', meaning: 'tudo bem' }
    await saveSlangEntry(entry)
    expect(await loadSlangEntries()).toEqual([entry])

    await saveSlangEntry({ ...entry, meaning: 'combina' })
    expect((await db.slangEntries.get(entry.id))?.meaning).toBe('combina')

    await removeSlangEntry(entry.id)
    expect(await loadSlangEntries()).toEqual([])
  })
})
