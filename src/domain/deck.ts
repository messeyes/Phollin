export type DeckKind = 'platform' | 'personal'

export interface Deck {
  id: string
  name: string
  description: string
  kind: DeckKind
  theme?: string
  wordIds: string[]
}
