import { afterEach, describe, expect, it, vi } from 'vitest'
import type { WiktionaryEntry } from '../domain/wiktionary'
import {
  loadWiktionarySlang,
  normalizeWiktionaryWord,
  searchWiktionary,
  suggestWiktionary,
} from './wiktionary'

const entries: WiktionaryEntry[] = [
  {
    id: 'wikt:chanter:VERB',
    word: 'chanter',
    normalized: 'chanter',
    partOfSpeech: 'VERB',
    translation: 'cantar',
    translations: ['cantar'],
    definition: 'Produire des sons avec la voix.',
    meanings: ['cantar'],
    example: 'Je chante.',
    exampleTranslation: 'Eu canto.',
    tags: [],
    forms: ['chante', 'chanté'],
  },
  {
    id: 'wikt:chanson:NOUN',
    word: 'chanson',
    normalized: 'chanson',
    partOfSpeech: 'NOUN',
    translation: 'canção',
    translations: ['canção'],
    meanings: ['canção'],
    tags: [],
    forms: [],
  },
]

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('dicionário offline do Wiktionary', () => {
  it('busca sem acento, usa formas flexionadas e sugere palavras', async () => {
    expect(normalizeWiktionaryWord('Élève')).toBe('eleve')

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request) => {
        const url = String(input)
        const body = url.includes('index.json')
          ? { generatedAt: '2026-01-01', source: 'kaikki.org', license: 'CC BY-SA 4.0', letters: ['c'], count: 2, slangCount: 0 }
          : url.includes('slang.json')
            ? [entries[0]]
            : entries
        return { ok: true, json: async () => body }
      }),
    )

    expect((await searchWiktionary('chante')).map((entry) => entry.word)).toEqual(['chanter'])
    expect((await searchWiktionary('chanté')).map((entry) => entry.word)).toEqual(['chanter'])
    expect(await suggestWiktionary('chan')).toEqual(['chanson', 'chanter'])
    expect((await loadWiktionarySlang()).map((entry) => entry.word)).toEqual(['chanter'])
  })
})
