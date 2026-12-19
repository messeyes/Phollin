import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DictionaryEntryRow, WiktionaryEntry } from '../../domain/wiktionary'
import { db } from './db'
import { LEVELS } from '../../domain/vocabulary'
import { selectFreshWords } from '../../domain/study/selection'
import { vocabularyService } from './vocabulary-service'

function row(word: string, overrides: Partial<WiktionaryEntry> = {}): DictionaryEntryRow {
  const entry: WiktionaryEntry = {
    id: `wikt:${word}:NOUN`,
    word,
    normalized: word,
    partOfSpeech: 'NOUN',
    translations: [`${word} pt`],
    meanings: [`definition ${word}`],
    tags: [],
    forms: [],
    ...overrides,
  }
  return { ...entry, searchKeys: [entry.normalized] }
}

beforeEach(async () => {
  await Promise.all([db.dictionaryEntries.clear(), db.dictionaryMeta.clear()])
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('{}', { status: 200 })),
  )
})

afterAll(async () => {
  vi.unstubAllGlobals()
  await db.delete()
})

describe('vocabularyService', () => {
  it('conta por nível usando o nível do dicionário', async () => {
    await db.dictionaryEntries.bulkPut([
      row('maison', { level: 'A1' }),
      row('chat', { level: 'A1' }),
      row('cuisine', { level: 'A2' }),
      row('mot', { level: 'C2' }),
    ])

    expect(await vocabularyService.countByLevel()).toEqual({
      A1: 2,
      A2: 1,
      B1: 0,
      B2: 0,
      C1: 0,
      C2: 1,
    })
  })

  it('filtra palavras por nível e exclui ids', async () => {
    await db.dictionaryEntries.bulkPut([
      row('maison', { level: 'A1' }),
      row('chat', { level: 'A1' }),
      row('cuisine', { level: 'A2' }),
    ])

    const words = await vocabularyService.getStudyWords('A1', ['wikt:chat:NOUN'])

    expect(words.map((word) => word.id)).toEqual(['wikt:maison:NOUN'])
    expect(words[0]).toMatchObject({
      id: 'wikt:maison:NOUN',
      lemma: 'maison',
      level: 'A1',
      translations: ['maison pt'],
      partOfSpeech: 'NOUN',
    })
  })

  it('mantém apenas uma entrada por palavra visível no mesmo nível', async () => {
    await db.dictionaryEntries.bulkPut([
      row('un', { id: 'wikt:un:DET', partOfSpeech: 'DET', level: 'A1' }),
      row('un', { id: 'wikt:un:PRON', partOfSpeech: 'PRON', level: 'A1' }),
      row('un', { id: 'wikt:un:NOUN', partOfSpeech: 'NOUN', gender: 'masculine', level: 'A1' }),
    ])

    const words = await vocabularyService.getStudyWords('A1')

    expect(words.map((word) => word.id).sort()).toEqual(['wikt:un:DET', 'wikt:un:NOUN'])
  })

  it('exclui entradas sem tradução em português mesmo com definição em francês', async () => {
    await db.dictionaryEntries.bulkPut([
      row('maison', { level: 'A1', translations: ['casa'] }),
      row('mystere', { level: 'A1', translations: [], meanings: ['définition en français'] }),
    ])

    const words = await vocabularyService.getStudyWords('A1')

    expect(words.map((word) => word.id)).toEqual(['wikt:maison:NOUN'])
    expect(words[0].translations).toEqual(['casa'])
    expect(await vocabularyService.getWordById('wikt:mystere:NOUN')).toBeNull()
  })

  it('mantém palavras sem nível apenas em Todos', async () => {
    await db.dictionaryEntries.bulkPut([
      row('maison', { level: 'A1' }),
      row('mystere'),
    ])

    const all = await vocabularyService.getStudyWords()
    const a1 = await vocabularyService.getStudyWords('A1')
    const b1 = await vocabularyService.getStudyWords('B1')

    expect(all.map((word) => word.id).sort()).toEqual(['wikt:maison:NOUN', 'wikt:mystere:NOUN'])
    expect(all.find((word) => word.id === 'wikt:mystere:NOUN')?.level).toBe('UNLEVELED')
    expect(a1.map((word) => word.id)).toEqual(['wikt:maison:NOUN'])
    expect(b1).toEqual([])
  })

  it('aplica o índice levels.json a entradas antigas sem nível', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ 'wikt:maison:NOUN': 'A2' }), { status: 200 }),
      ),
    )
    await db.dictionaryEntries.put(row('maison'))

    expect((await vocabularyService.countByLevel()).A2).toBe(1)
    expect((await vocabularyService.getStudyWords('A2')).map((item) => item.id)).toEqual([
      'wikt:maison:NOUN',
    ])
  })

  it('busca palavra por id e deriva artigo só de substantivo', async () => {
    await db.dictionaryEntries.put(row('école', { gender: 'feminine', level: 'A1' }))
    await db.dictionaryEntries.put(
      row('labile', { id: 'wikt:labile:ADJ', partOfSpeech: 'ADJ', gender: 'masculine', level: 'C2' }),
    )

    const adjective = await vocabularyService.getWordById('wikt:labile:ADJ')
    expect(adjective?.article).toBeUndefined()

    const word = await vocabularyService.getWordById('wikt:école:NOUN')

    expect(word).toMatchObject({
      id: 'wikt:école:NOUN',
      lemma: 'école',
      article: "l'",
      level: 'A1',
      gender: 'feminine',
    })
    expect(await vocabularyService.getWordById('nao-existe')).toBeNull()
  })

  it('faz countByLevel igual ao total de palavras distintas que o sorteio produz', async () => {
    const entries: DictionaryEntryRow[] = [
      row('un', { id: 'wikt:un:DET', partOfSpeech: 'DET', level: 'A1' }),
      row('un', { id: 'wikt:un:PRON', partOfSpeech: 'PRON', level: 'A1' }),
      row('maison', { level: 'A1' }),
      row('sans', { level: 'A1', translations: [] }),
    ]
    for (const level of LEVELS) {
      entries.push(row(`mot${level.toLowerCase()}`, { level }))
    }
    entries.push(row('horsniveau'))
    await db.dictionaryEntries.bulkPut(entries)

    const counts = await vocabularyService.countByLevel()
    for (const level of LEVELS) {
      const pool = await vocabularyService.getStudyWords(level)
      const seen = new Map<string, number>()
      const produced = new Set<string>()

      for (let round = 0; round < pool.length; round += 1) {
        const result = selectFreshWords(pool, seen, 1, () => 0.3)
        expect(result.words).toHaveLength(1)
        const id = result.words[0].id
        produced.add(id)
        seen.set(id, round + 1)
      }

      expect(counts[level]).toBe(pool.length)
      expect(produced.size).toBe(counts[level])
    }
    expect((await vocabularyService.getStudyWords()).some((word) => word.id === 'wikt:horsniveau:NOUN')).toBe(true)
  })
})
