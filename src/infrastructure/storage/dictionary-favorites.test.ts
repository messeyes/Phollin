import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import {
  addDictionaryFavorite,
  removeDictionaryFavorite,
} from './dictionary-favorites'
import type { WiktionaryEntry } from '../../domain/wiktionary'

const entry: WiktionaryEntry = {
  id: 'wikt:peluche:NOUN',
  word: 'peluche',
  normalized: 'peluche',
  partOfSpeech: 'NOUN',
  translations: ['pelúcia'],
  meanings: ['Objeto de pelúcia'],
  tags: ['argot'],
  forms: ['peluches'],
}

describe('favoritos do dicionário', () => {
  beforeEach(async () => {
    await Promise.all([
      db.customWords.clear(),
      db.favorites.clear(),
    ])
  })

  it('salva explicitamente a entrada como palavra pessoal e favorito', async () => {
    expect(await db.favorites.count()).toBe(0)

    await addDictionaryFavorite(entry)

    const word = await db.customWords.get(entry.id)
    expect(word).toMatchObject({
      id: entry.id,
      lemma: 'peluche',
      translations: ['pelúcia'],
      register: 'slang',
      source: 'wiktionary',
    })
    expect(await db.favorites.get(entry.id)).toEqual({ id: entry.id })
  })

  it('remove palavra pessoal e favorito juntos', async () => {
    await addDictionaryFavorite(entry)
    await removeDictionaryFavorite(entry.id)

    expect(await db.customWords.get(entry.id)).toBeUndefined()
    expect(await db.favorites.get(entry.id)).toBeUndefined()
  })
})
