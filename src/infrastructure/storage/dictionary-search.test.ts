import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { normalizeWiktionaryWord } from '../../domain/dictionary/normalize'
import type { DictionaryEntryRow, WiktionaryEntry } from '../../domain/wiktionary'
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
    [entry.word, ...entry.forms, ...entry.translations].map((value) => normalizeWiktionaryWord(value)),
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

  it('filtra pela letra inicial sem digitar', async () => {
    const result = await searchDictionaryEntries({ letter: 'l' })
    expect(result.entries.map((entry) => entry.word)).toEqual(['livre'])
    expect(result.total).toBe(1)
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

  it('conta e pagina entradas únicas, não chaves do índice', async () => {
    await db.dictionaryEntries.clear()
    const entry = row('aimer', {
      forms: ['aime'],
      translations: ['amar', 'adorar'],
    })
    await db.dictionaryEntries.put(entry)

    const result = await searchDictionaryEntries({ query: 'a' })

    expect(result.total).toBe(1)
    expect(result.entries.map((item) => item.word)).toEqual(['aimer'])
  })

  it('coloca a correspondência exata antes das demais', async () => {
    await db.dictionaryEntries.clear()
    await db.dictionaryEntries.bulkPut([
      row('abri', { translations: ['chat'] }),
      row('chat', { translations: ['gato'] }),
    ])

    const result = await searchDictionaryEntries({ query: 'chat' })

    expect(result.entries.map((entry) => entry.word)).toEqual(['chat', 'abri'])
  })

  it('mantém cote, côte e côté como entradas distintas na busca sem acento', async () => {
    await db.dictionaryEntries.clear()
    await db.dictionaryEntries.bulkPut([
      row('cote', { normalized: 'cote' }),
      row('côte', { normalized: 'cote' }),
      row('côté', { normalized: 'cote' }),
    ])

    const result = await searchDictionaryEntries({ query: 'cote' })

    expect(result.total).toBe(3)
    expect(new Set(result.entries.map((entry) => entry.word))).toEqual(
      new Set(['cote', 'côte', 'côté']),
    )
  })
})
