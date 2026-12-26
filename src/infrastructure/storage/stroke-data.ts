import { parseStrokeData, type StrokeData } from '../../domain/japanese/strokes'

const cache = new Map<string, StrokeData | null>()

function strokeFile(character: string): string | null {
  if ([...character].length !== 1) return null
  const codePoint = character.codePointAt(0)
  if (codePoint === undefined) return null
  return `${codePoint.toString(16).padStart(5, '0')}.json`
}

export async function loadStrokeData(character: string): Promise<StrokeData | null> {
  if (cache.has(character)) return cache.get(character) ?? null
  const file = strokeFile(character)
  if (!file) {
    cache.set(character, null)
    return null
  }
  try {
    const response = await fetch(
      `${import.meta.env.BASE_URL}data/japanese/strokes/${encodeURIComponent(file)}`,
    )
    if (!response.ok) {
      cache.set(character, null)
      return null
    }
    const parsed = parseStrokeData(await response.json())
    const result = parsed && parsed.character === character ? parsed : null
    cache.set(character, result)
    return result
  } catch {
    cache.set(character, null)
    return null
  }
}
