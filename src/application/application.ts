import type { AppPorts } from './ports'
import { createDictionaryUseCases } from './use-cases/dictionary'
import { createGamificationUseCases } from './use-cases/gamification'
import { createKanjiUseCases } from './use-cases/kanji'
import { createLibraryUseCases } from './use-cases/library'
import { createPreferencesUseCases } from './use-cases/preferences'
import { createProfileUseCases } from './use-cases/profile'
import { createSpeechUseCases } from './use-cases/speech'
import { createStudyUseCases } from './use-cases/study'
import { createStudyRhythmUseCases } from './use-cases/study-rhythm'
import { createTrailUseCases } from './use-cases/trail'
import { createUserDataUseCases } from './use-cases/user-data'
import { createWritingUseCases } from './use-cases/writing'

export function createApplication(ports: AppPorts) {
  return {
    ports,
    study: createStudyUseCases(ports),
    rhythm: createStudyRhythmUseCases(ports),
    profile: createProfileUseCases(ports),
    dictionary: createDictionaryUseCases(ports),
    library: createLibraryUseCases(ports),
    preferences: createPreferencesUseCases(ports),
    userData: createUserDataUseCases(ports),
    speech: createSpeechUseCases(ports),
    trail: createTrailUseCases(ports),
    gamification: createGamificationUseCases(ports),
    kanji: createKanjiUseCases(ports),
    writing: createWritingUseCases(ports),
  }
}

export type AppServices = ReturnType<typeof createApplication>
