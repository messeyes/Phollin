import { languageKey } from '../../domain/language/config'
import {
  emptyKanjiProgress,
  parseKanjiProgress,
  type KanjiProgressState,
} from '../../domain/japanese/kanji-progress'
import type { AppPorts } from '../ports'

export function createKanjiUseCases(ports: AppPorts) {
  const key = languageKey('ja', 'kanji')

  return {
    loadProgress: async (): Promise<KanjiProgressState> => {
      const stored = await ports.language.getSetting(key)
      return parseKanjiProgress(stored)
    },
    saveProgress: (state: KanjiProgressState) => ports.language.setSetting(key, state),
    empty: emptyKanjiProgress,
  }
}
