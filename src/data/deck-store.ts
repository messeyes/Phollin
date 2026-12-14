import type { Deck } from '../domain/deck'
import type { VocabularyItem } from '../domain/vocabulary'
import { db } from './db'

interface PlatformDeckDefinition {
  id: string
  name: string
  theme: string
}

const PLATFORM_DECKS: PlatformDeckDefinition[] = [
  { id: 'platform:saudacoes', name: 'Saudações', theme: 'saudações' },
  { id: 'platform:verbos', name: 'Verbos essenciais', theme: 'verbos essenciais' },
  { id: 'platform:numeros', name: 'Números', theme: 'números' },
  { id: 'platform:expressoes', name: 'Expressões cotidianas', theme: 'expressões cotidianas' },
]

const PERSONAL_DECKS: Deck[] = [
  {
    id: 'personal:vocabulario',
    name: 'Vocabulário pessoal',
    description: 'Palavras que você adicionou ao dicionário.',
    kind: 'personal',
    wordIds: [],
  },
  {
    id: 'personal:livros',
    name: 'Palavras de livros',
    description: 'Palavras encontradas nas suas leituras.',
    kind: 'personal',
    wordIds: [],
  },
  {
    id: 'personal:aulas',
    name: 'Anotações de aulas',
    description: 'Palavras das suas aulas de francês.',
    kind: 'personal',
    wordIds: [],
  },
  {
    id: 'personal:expressoes',
    name: 'Expressões favoritas',
    description: 'Expressões que você quer guardar.',
    kind: 'personal',
    wordIds: [],
  },
]

function buildPlatformDecks(vocabulary: readonly VocabularyItem[]): Deck[] {
  return PLATFORM_DECKS.map((definition) => ({
    id: definition.id,
    name: definition.name,
    description: 'Baralho disponibilizado pela plataforma.',
    kind: 'platform',
    theme: definition.theme,
    wordIds: vocabulary
      .filter((item) => item.theme === definition.theme)
      .map((item) => item.id),
  }))
}

export async function loadDecks(vocabulary: readonly VocabularyItem[]): Promise<Deck[]> {
  const defaults = [...buildPlatformDecks(vocabulary), ...PERSONAL_DECKS]
  const saved = await db.decks.toArray()
  const savedById = new Map(saved.map((deck) => [deck.id, deck]))
  const missing = defaults.filter((deck) => !savedById.has(deck.id))

  if (missing.length > 0) {
    await db.decks.bulkPut(missing)
  }

  const customPersonal = saved.filter(
    (deck) => !defaults.some((entry) => entry.id === deck.id),
  )

  return [
    ...defaults.map((deck) => savedById.get(deck.id) ?? deck),
    ...customPersonal,
  ]
}

export async function saveDeck(deck: Deck): Promise<void> {
  await db.decks.put(deck)
}

export async function addWordsToDeck(
  deckId: string,
  wordIds: readonly string[],
): Promise<void> {
  const deck = await db.decks.get(deckId)
  if (!deck) return

  const merged = [...new Set([...deck.wordIds, ...wordIds])]
  await db.decks.put({ ...deck, wordIds: merged })
}

export async function removeDeck(id: string): Promise<void> {
  await db.decks.delete(id)
}

export function newDeck(name: string): Deck {
  return {
    id: `personal:${crypto.randomUUID()}`,
    name: name.trim(),
    description: 'Baralho personalizado.',
    kind: 'personal',
    wordIds: [],
  }
}
