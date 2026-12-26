import { languageKey } from '../../domain/language/config'
import { emptyTrailState, parseTrailState, type TrailState } from '../../domain/japanese/trail'
import type { AppPorts } from '../ports'

export function createTrailUseCases(ports: AppPorts) {
  const key = languageKey('ja', 'trail')

  return {
    loadTrail: async (): Promise<TrailState> => {
      const stored = await ports.language.getSetting(key)
      return parseTrailState(stored)
    },
    saveTrail: (state: TrailState) => ports.language.setSetting(key, state),
    emptyTrail: emptyTrailState,
  }
}
