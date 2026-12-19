import type { LanguageCode } from '../../domain/language/config'
import type { FlashcardPreferences } from '../../domain/study/preferences'
import type { PlannerSettings } from '../../domain/study-plan/planner'
import type { AppPorts } from '../ports'

export function createPreferencesUseCases(ports: AppPorts) {
  return {
    loadFlashcardPreferences: (language: LanguageCode) =>
      ports.flashcardPreferences.load(language),
    saveFlashcardPreferences: (preferences: FlashcardPreferences, language: LanguageCode) =>
      ports.flashcardPreferences.save(preferences, language),
    loadPlanner: async () => {
      const [settings, days] = await Promise.all([
        ports.planner.loadSettings(),
        ports.planner.loadDays(),
      ])
      return { settings, days }
    },
    savePlannerSettings: (settings: PlannerSettings) => ports.planner.saveSettings(settings),
    saveSetting: (key: string, value: unknown) => ports.language.setSetting(key, value),
    loadSetting: (key: string) => ports.language.getSetting(key),
  }
}
