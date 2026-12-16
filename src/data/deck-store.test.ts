import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { VOCABULARY } from './vocabulary'
import { db } from './db'
import {
  addWordsToDeck,
  loadDecks,
  loadFlashcardPreferences,
  newDeck,
  removeDeck,
  saveDeck,
  saveFlashcardPreferences,
} from './deck-store'

beforeEach(async () => {
  await db.decks.clear()
})

afterAll(async () => {
  await db.delete()
})

describe('loadDecks', () => {
  it('cria os quatro baralhos da plataforma e os quatro pessoais', async () => {
    const decks = await loadDecks(VOCABULARY)

    expect(decks).toHaveLength(8)
    expect(decks.filter((deck) => deck.kind === 'platform').map((deck) => deck.name)).toEqual([
      'Saudações',
      'Verbos essenciais',
      'Números',
      'Expressões cotidianas',
    ])
    expect(decks.filter((deck) => deck.kind === 'personal').map((deck) => deck.name)).toEqual([
      'Vocabulário pessoal',
      'Palavras de livros',
      'Anotações de aulas',
      'Expressões favoritas',
    ])
  })

  it('preenche os baralhos da plataforma com palavras da base', async () => {
    const decks = await loadDecks(VOCABULARY)
    const known = new Set(VOCABULARY.map((item) => item.id))

    for (const deck of decks.filter((entry) => entry.kind === 'platform')) {
      expect(deck.wordIds.length).toBeGreaterThan(0)
      expect(deck.wordIds.every((id) => known.has(id))).toBe(true)
    }
  })

  it('não duplica os baralhos ao carregar de novo', async () => {
    await loadDecks(VOCABULARY)
    const decks = await loadDecks(VOCABULARY)

    expect(decks).toHaveLength(8)
  })
})

describe('baralhos pessoais no IndexedDB', () => {
  it('cria, lê, renomeia e apaga um baralho', async () => {
    await loadDecks(VOCABULARY)
    const deck = newDeck('Meu baralho')

    await saveDeck(deck)
    expect((await loadDecks(VOCABULARY)).some((entry) => entry.id === deck.id)).toBe(true)

    await saveDeck({ ...deck, name: 'Renomeado' })
    const renamed = (await loadDecks(VOCABULARY)).find((entry) => entry.id === deck.id)
    expect(renamed?.name).toBe('Renomeado')

    await removeDeck(deck.id)
    expect((await loadDecks(VOCABULARY)).some((entry) => entry.id === deck.id)).toBe(false)
  })

  it('guarda e valida as preferências de estudo', async () => {
    await saveFlashcardPreferences({ level: 'B1', perSession: 15 })
    expect(await loadFlashcardPreferences()).toEqual({ level: 'B1', perSession: 15 })

    await db.settings.bulkPut([
      { key: 'flashcardLevel', value: 'invalido' },
      { key: 'flashcardsPerSession', value: 999 },
    ])
    expect(await loadFlashcardPreferences()).toEqual({ level: 'ALL', perSession: 10 })
  })

  it('adiciona palavras sem duplicar', async () => {
    await loadDecks(VOCABULARY)
    await addWordsToDeck('personal:vocabulario', ['fr:bonjour:INTJ'])
    await addWordsToDeck('personal:vocabulario', ['fr:bonjour:INTJ', 'fr:merci:INTJ'])

    const deck = (await loadDecks(VOCABULARY)).find(
      (entry) => entry.id === 'personal:vocabulario',
    )
    expect(deck?.wordIds).toEqual(['fr:bonjour:INTJ', 'fr:merci:INTJ'])
  })
})
