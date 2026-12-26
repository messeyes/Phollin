import { languageKey, type LanguageCode } from '../../domain/language/config'
import {
  addXp,
  emptyXpState,
  levelForXp,
  parseXpState,
  xpForAction,
  type XpAction,
  type XpState,
} from '../../domain/japanese/gamification'
import type { AppPorts } from '../ports'

export function createGamificationUseCases(ports: AppPorts) {
  const keyFor = (language: LanguageCode) => languageKey(language, 'xp')

  const loadXp = async (language: LanguageCode = 'ja'): Promise<XpState> => {
    const stored = await ports.language.getSetting(keyFor(language))
    return parseXpState(stored)
  }

  return {
    loadXp,
    addXp: async (amount: number, language: LanguageCode = 'ja'): Promise<XpState> => {
      const current = await loadXp(language)
      const next = addXp(current, amount)
      await ports.language.setSetting(keyFor(language), next)
      return next
    },
    award: async (action: XpAction, language: LanguageCode = 'ja'): Promise<XpState> => {
      const current = await loadXp(language)
      const next = addXp(current, xpForAction(action))
      await ports.language.setSetting(keyFor(language), next)
      return next
    },
    level: (xp: number) => levelForXp(xp),
    empty: emptyXpState,
  }
}
