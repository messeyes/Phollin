import { describe, expect, it } from 'vitest'
import { ALL_LEVELS, LEVELS } from '../../domain/vocabulary'
import { LISTENING_KINDS } from '../../domain/listening'
import { LEGACY_LISTENING_IDS, LISTENING_RESOURCES } from './listening'

describe('recursos de listening', () => {
  it('tem ids únicos, tipos e níveis válidos e links https', () => {
    const ids = LISTENING_RESOURCES.map((resource) => resource.id)

    expect(new Set(ids).size).toBe(ids.length)
    expect(LISTENING_RESOURCES.length).toBeGreaterThan(0)
    for (const id of LEGACY_LISTENING_IDS) expect(ids).not.toContain(id)

    for (const resource of LISTENING_RESOURCES) {
      expect(LISTENING_KINDS).toContain(resource.kind)
      expect(LEVELS).toContain(resource.level)
      expect(ALL_LEVELS).toContain(resource.level)
      expect(resource.url.startsWith('https://')).toBe(true)
      expect(resource.title.trim()).not.toBe('')
    }
  })
})
