import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { normalizeWiktionaryWord } from '../dictionary/wiktionary'
import type { DictionaryEntryRow, WiktionaryEntry } from '../domain/wiktionary'
import { db } from './db'
import { searchDictionaryEntries, suggestDictionaryEntries } from './dictionary-search'

function row(
  word: string,
  overrides: Partial<WiktionaryEntry> = {},
): DictionaryEntryRow {
  const entry: WiktionaryEntry = {
    id: `wikt:${word}:VERB`,
    word,
    normalized: word,
    partOfSpeech: 'VERB',
    translations: [],
    meanings: [],
    tags: [],
    forms: [],
    ...overrides,
  }
  const keys = new Set(
    [entry.word, ...entry.forms, ...entry.translations].map(normalizeWiktionaryWord),
  )
  return { ...entry, searchKeys: [...keys] }
}

describe('dictionary-search', () => {
  beforeEach(async () => {
    const rows = [
      row('chanter', { forms: ['chante', 'chanté'], translations: ['cantar'] }),
      row('livre', { translations: ['livro'], level: 'A1' }),
      row('bonjour', { translations: ['olá'] }),
    ]
    await db.dictionaryEntries.clear()
    await db.dictionaryIndex.clear()
    await db.dictionaryEntries.bulkPut(rows)
    await db.dictionaryIndex.bulkPut(
      rows.flatMap((entry) =>
        entry.searchKeys.map((key) => ({ key, entryId: entry.id })),
      ),
    )
  })

  it('navega pela base quando a consulta está vazia', async () => {
    const result = await searchDictionaryEntries({ limit: 2 })
    expect(result.entries.map((entry) => entry.word)).toEqual(['bonjour', 'chanter'])
    expect(result.total).toBe(3)
  })

  it('encontra palavra por prefixo sem acento', async () => {
    const result = await searchDictionaryEntries({ query: 'chante' })
    expect(result.entries.map((entry) => entry.word)).toEqual(['chanter'])
  })

  it('encontra palavra pela tradução em português', async () => {
    const result = await searchDictionaryEntries({ query: 'livro' })
    expect(result.entries.map((entry) => entry.word)).toEqual(['livre'])
  })

  it('filtra por nível quando a fonte informa', async () => {
    const result = await searchDictionaryEntries({ level: 'A1' })
    expect(result.entries.map((entry) => entry.word)).toEqual(['livre'])
  })

  it('pagina os resultados', async () => {
    const result = await searchDictionaryEntries({ limit: 1, offset: 2 })
    expect(result.entries.map((entry) => entry.word)).toEqual(['livre'])
    expect(result.total).toBe(3)
  })

  it('sugere palavras únicas a partir de formas e traduções', async () => {
    const suggestions = await suggestDictionaryEntries('chant')
    expect(suggestions).toEqual(['chanter'])
  })
})
