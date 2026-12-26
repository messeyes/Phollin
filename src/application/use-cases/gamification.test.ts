import { describe, expect, it } from 'vitest'
import type { AppPorts } from '../ports'
import { createGamificationUseCases } from './gamification'

describe('gamification storage', () => {
  it('stores xp per language under phollin:ja:xp', async () => {
    const settings = new Map<string, unknown>()
    const ports = {
      language: {
        getSetting: async (key: string) => settings.get(key),
        setSetting: async (key: string, value: unknown) => {
          settings.set(key, value)
        },
      },
    } as unknown as AppPorts
    const gamification = createGamificationUseCases(ports)

    await gamification.award('correct', 'ja')
    await gamification.addXp(5, 'ja')

    expect(settings.get('phollin:ja:xp')).toEqual({ version: 1, xp: 15 })
    expect(await gamification.loadXp('ja')).toEqual({ version: 1, xp: 15 })
  })
})
