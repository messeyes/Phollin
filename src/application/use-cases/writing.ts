import { languageKey } from '../../domain/language/config'
import {
  emptyWritingProgress,
  parseWritingProgress,
  type WritingProgressState,
} from '../../domain/japanese/writing-progress'
import type { AppPorts } from '../ports'

export function createWritingUseCases(ports: AppPorts) {
  const key = languageKey('ja', 'writing')

  return {
    loadStroke: (character: string) => ports.strokes.load(character),
    loadProgress: async (): Promise<WritingProgressState> => {
      const stored = await ports.language.getSetting(key)
      return parseWritingProgress(stored)
    },
    saveProgress: (state: WritingProgressState) => ports.language.setSetting(key, state),
    empty: emptyWritingProgress,
  }
}
