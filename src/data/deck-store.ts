import type { Deck } from '../domain/deck'
import { ALL_LEVELS, type Level, type VocabularyItem } from '../domain/vocabulary'
import { db } from './db'

export interface FlashcardPreferences {
  level: Level | 'ALL'
  perSession: number
}

export const DEFAULT_FLASHCARD_PREFERENCES: FlashcardPreferences = {
  level: 'ALL',
  perSession: 10,
}

export async function loadFlashcardPreferences(): Promise<FlashcardPreferences> {
  const [level, perSession] = await Promise.all([
    db.settings.get('flashcardLevel'),
    db.settings.get('flashcardsPerSession'),
  ])
  const savedLevel = level?.value

  return {
    level:
      savedLevel === 'ALL' || ALL_LEVELS.some((item) => item === savedLevel)
        ? (savedLevel as FlashcardPreferences['level'])
        : DEFAULT_FLASHCARD_PREFERENCES.level,
    perSession:
      typeof perSession?.value === 'number' &&
      Number.isInteger(perSession.value) &&
      perSession.value >= 1 &&
      perSession.value <= 200
        ? perSession.value
        : DEFAULT_FLASHCARD_PREFERENCES.perSession,
  }
}

export async function saveFlashcardPreferences(preferences: FlashcardPreferences): Promise<void> {
  await db.settings.bulkPut([
    { key: 'flashcardLevel', value: preferences.level },
    { key: 'flashcardsPerSession', value: preferences.perSession },
  ])
}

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
