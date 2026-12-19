import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createCustomWord } from '../../domain/custom-word'
import { db } from './db'
import {
  addCustomWords,
  loadCustomWords,
  loadFavorites,
  saveFavorite,
} from './vocabulary-store'

const MÉLANGE = createCustomWord('mélange', 'mistura')
const PRÊT = createCustomWord('prêt', 'pronto')

beforeEach(async () => {
  await db.customWords.clear()
  await db.favorites.clear()
})

afterAll(async () => {
  await db.delete()
})

describe('palavras pessoais no IndexedDB', () => {
  it('começa vazio', async () => {
    expect(await loadCustomWords()).toEqual([])
  })

  it('salva e lê uma palavra pessoal', async () => {
    await addCustomWords([MÉLANGE])

    expect(await loadCustomWords()).toEqual([MÉLANGE])
  })

  it('salva várias palavras de uma vez', async () => {
    await addCustomWords([MÉLANGE, PRÊT])

    expect((await loadCustomWords()).map((item) => item.id)).toEqual([
      'fr:mélange:OTHER',
      'fr:prêt:OTHER',
    ])
  })

  it('substitui a palavra de mesmo id', async () => {
    await addCustomWords([MÉLANGE])
    await addCustomWords([{ ...MÉLANGE, translations: ['mistura corrigida'] }])

    const loaded = await loadCustomWords()
    expect(loaded).toHaveLength(1)
    expect(loaded[0]?.translations).toEqual(['mistura corrigida'])
  })
})

describe('favoritos no IndexedDB', () => {
  it('começa vazio', async () => {
    expect((await loadFavorites()).size).toBe(0)
  })

  it('salva e lê um favorito', async () => {
    await saveFavorite('fr:maison:NOUN', true)

    expect((await loadFavorites()).has('fr:maison:NOUN')).toBe(true)
  })

  it('remove um favorito', async () => {
    await saveFavorite('fr:maison:NOUN', true)
    await saveFavorite('fr:maison:NOUN', false)

    expect((await loadFavorites()).has('fr:maison:NOUN')).toBe(false)
  })

  it('guarda vários favoritos', async () => {
    await saveFavorite('fr:maison:NOUN', true)
    await saveFavorite('fr:chat:NOUN', true)

    expect([...(await loadFavorites())].sort()).toEqual(['fr:chat:NOUN', 'fr:maison:NOUN'])
  })
})
