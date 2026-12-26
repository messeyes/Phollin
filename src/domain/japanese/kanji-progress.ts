export type KanjiStatus = 'new' | 'learning' | 'mastered'
export type StoredKanjiStatus = Exclude<KanjiStatus, 'new'>

export interface KanjiProgressState {
  version: 1
  items: Record<string, StoredKanjiStatus>
}

export function emptyKanjiProgress(): KanjiProgressState {
  return { version: 1, items: {} }
}

export function parseKanjiProgress(value: unknown): KanjiProgressState {
  const state = emptyKanjiProgress()
  if (!value || typeof value !== 'object') return state
  const items = (value as { items?: unknown }).items
  if (!items || typeof items !== 'object') return state
  for (const [kanji, status] of Object.entries(items)) {
    if (status === 'learning' || status === 'mastered') state.items[kanji] = status
  }
  return state
}

export function markKanjiStatus(
  state: KanjiProgressState,
  kanji: string,
  status: StoredKanjiStatus,
): KanjiProgressState {
  const current = state.items[kanji]
  if (current === status || current === 'mastered') return state
  return { ...state, items: { ...state.items, [kanji]: status } }
}

export function markKanjiList(
  state: KanjiProgressState,
  kanji: readonly string[],
  status: StoredKanjiStatus,
): KanjiProgressState {
  let next = state
  for (const item of kanji) next = markKanjiStatus(next, item, status)
  return next
}

export function kanjiProgressStatus(state: KanjiProgressState, kanji: string): KanjiStatus {
  return state.items[kanji] ?? 'new'
}

export function collectedKanji(
  state: KanjiProgressState,
  kanji: readonly string[],
): string[] {
  return kanji.filter((item) => state.items[item] !== undefined)
}
