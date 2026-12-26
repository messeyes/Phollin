export interface WritingCharacterProgress {
  attempts: number
  correctStrokes: number
  correctCharacters: number
  lastPractice: string | null
}

export interface WritingProgressState {
  version: 1
  characters: Record<string, WritingCharacterProgress>
  lastPractice: string | null
}

export function emptyWritingProgress(): WritingProgressState {
  return { version: 1, characters: {}, lastPractice: null }
}

function emptyCharacter(): WritingCharacterProgress {
  return { attempts: 0, correctStrokes: 0, correctCharacters: 0, lastPractice: null }
}

export function parseWritingProgress(value: unknown): WritingProgressState {
  const state = emptyWritingProgress()
  if (!value || typeof value !== 'object') return state
  const raw = value as { characters?: unknown; lastPractice?: unknown }
  if (typeof raw.lastPractice === 'string') state.lastPractice = raw.lastPractice
  if (!raw.characters || typeof raw.characters !== 'object') return state
  for (const [character, entry] of Object.entries(raw.characters)) {
    if (!entry || typeof entry !== 'object') continue
    const item = entry as Partial<WritingCharacterProgress>
    const number = (candidate: unknown) =>
      typeof candidate === 'number' && Number.isFinite(candidate)
        ? Math.max(0, Math.floor(candidate))
        : 0
    state.characters[character] = {
      attempts: number(item.attempts),
      correctStrokes: number(item.correctStrokes),
      correctCharacters: number(item.correctCharacters),
      lastPractice: typeof item.lastPractice === 'string' ? item.lastPractice : null,
    }
    if (state.lastPractice === null && typeof item.lastPractice === 'string') {
      state.lastPractice = item.lastPractice
    }
  }
  return state
}

export function recordWritingAttempt(
  state: WritingProgressState,
  character: string,
  date: string,
): WritingProgressState {
  const current = state.characters[character] ?? emptyCharacter()
  return {
    version: 1,
    lastPractice: date,
    characters: {
      ...state.characters,
      [character]: {
        ...current,
        attempts: current.attempts + 1,
        lastPractice: date,
      },
    },
  }
}

export function recordWritingStroke(
  state: WritingProgressState,
  character: string,
  date: string,
): WritingProgressState {
  const current = state.characters[character] ?? emptyCharacter()
  return {
    version: 1,
    lastPractice: date,
    characters: {
      ...state.characters,
      [character]: {
        ...current,
        attempts: current.attempts + 1,
        correctStrokes: current.correctStrokes + 1,
        lastPractice: date,
      },
    },
  }
}

export function recordWritingCharacter(
  state: WritingProgressState,
  character: string,
  date: string,
): WritingProgressState {
  const current = state.characters[character] ?? emptyCharacter()
  return {
    version: 1,
    lastPractice: date,
    characters: {
      ...state.characters,
      [character]: {
        ...current,
        attempts: current.attempts + 1,
        correctCharacters: current.correctCharacters + 1,
        lastPractice: date,
      },
    },
  }
}

export function writtenCorrectly(
  state: WritingProgressState,
  character: string,
): number {
  return state.characters[character]?.correctCharacters ?? 0
}

export function practicedCharacters(state: WritingProgressState): string[] {
  return Object.keys(state.characters)
}
