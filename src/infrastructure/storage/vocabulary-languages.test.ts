import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DictionaryEntryRow, WiktionaryEntry } from '../../domain/wiktionary'
import { db } from './db'
import { vocabularyService } from './vocabulary-service'
import { normalizeWiktionaryWord } from '../../domain/dictionary/normalize'

function row(expected: DictionaryEntryRow): DictionaryEntryRow {
  return expected
}

beforeEach(async () => {
  await Promise.all([db.dictionaryEntries.clear(), db.dictionaryMeta.clear()])
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 200 })))
})

afterAll(async () => {
  vi.unstubAllGlobals()
  await db.delete()
})

describe('vocabulário multi-idioma', () => {
  it('separa inglês e japonês por idioma e camada de tradução', async () => {
    const base = (word: string, overrides: Partial<WiktionaryEntry>): WiktionaryEntry => ({
      id: word,
      word,
      normalized: word,
      partOfSpeech: 'NOUN',
      translations: [],
      meanings: [],
      tags: [],
      forms: [],
      ...overrides,
    })
    await db.dictionaryEntries.bulkPut([
      row({ ...base('school', { language: 'en', glossaryEn: ['a place of learning'], glossaryPt: ['escola'] }), level: 'A1', searchKeys: ['school'] }),
      row({ ...base('学校', { language: 'ja', reading: 'がっこう', romanization: 'gakkou', glossaryEn: ['school'], glossaryPt: ['escola'] }), level: 'N5', searchKeys: ['がっこう'] }),
    ])

    expect((await vocabularyService.getStudyWords('en', 'A1', 'pt')).map((w) => w.translations)).toEqual([['escola']])
    expect((await vocabularyService.getStudyWords('en', 'A1', 'en')).map((w) => w.translations)).toEqual([['a place of learning']])
    expect((await vocabularyService.getStudyWords('ja', 'N5', 'pt')).map((w) => w.lemma)).toEqual(['学校'])
    expect(await vocabularyService.countByLevel('ja', 'pt')).toMatchObject({ N5: 1, N4: 0, N3: 0, N2: 0, N1: 0 })
  })

  it('não usa glosa em inglês quando falta português', async () => {
    await db.dictionaryEntries.put({
      id: 'en:only-en:NOUN',
      language: 'en',
      word: 'only-en',
      normalized: 'only-en',
      partOfSpeech: 'NOUN',
      translations: [],
      glossaryEn: ['english only'],
      meanings: [],
      tags: [],
      forms: [],
      level: 'A1',
      searchKeys: ['only-en'],
    })
    expect(await vocabularyService.getStudyWords('en', 'A1', 'pt')).toEqual([])
    expect(await vocabularyService.getStudyWords('en', 'A1', 'en')).toHaveLength(1)
  })
})

describe('normalização japonesa', () => {
  it('normaliza kana, katakana, romaji e largura', () => {
    expect(normalizeWiktionaryWord('ガッコウ', 'ja')).toBe('がっこう')
    expect(normalizeWiktionaryWord('gakkou', 'ja')).toBe('がっこう')
    expect(normalizeWiktionaryWord('ＧＡＫＫＯＵ', 'ja')).toBe('がっこう')
    expect(normalizeWiktionaryWord('学校', 'ja')).toBe('学校')
  })
})
