import type { AppPorts } from '../../application/ports'
import type { LanguageLevel } from '../../domain/vocabulary'
import { todayLocal } from '../../domain/dates'
import { addDictionaryFavorite, removeDictionaryFavorite } from '../storage/dictionary-favorites'
import { searchDictionaryEntries, suggestDictionaryEntries } from '../storage/dictionary-search'
import {
  estimateDictionarySize,
  getDictionaryInstallState,
  loadDictionaryInstallStatus,
  loadDictionaryLevels,
  loadDictionarySlangEntries,
  removeDictionary,
  startDictionaryInstall,
  subscribeDictionaryInstall,
} from '../storage/dictionary-store'
import { loadFirstUseAt } from '../storage/first-use'
import {
  loadFlashcardPreferences,
  saveFlashcardPreferences,
} from '../storage/flashcard-preferences'
import { db } from '../storage/db'
import { loadListeningResources, newListeningResource, removeListeningResource, saveListeningResource } from '../storage/listening-store'
import { loadSlangEntries, newSlangEntry, removeSlangEntry, saveSlangEntry } from '../storage/slang-store'
import { migrateLegacyLanguageData } from '../storage/migrate'
import { loadPlannerSettings, loadStudyDays, recordStudyActivity, savePlannerSettings } from '../storage/planner-store'
import { loadProfileName, saveProfileName } from '../storage/profile-name'
import { loadProgress, replaceProgress, saveProgress } from '../storage/progress-store'
import { saveQuizSession, loadQuizSessions } from '../storage/quiz-sessions'
import { loadReviewEvents, logReview } from '../storage/review-events'
import { loadSeenWords, resetSeenWords, saveSeenWords } from '../storage/seen-words'
import { importUserData, parseUserData, serializeUserData } from '../storage/user-data'
import { vocabularyService } from '../storage/vocabulary-service'
import { addCustomWords, loadCustomWords, loadFavorites, saveFavorite } from '../storage/vocabulary-store'
import { findVoice, speakUtterance } from '../speech/speech'
import { loadStrokeData } from '../storage/stroke-data'

function speechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function createAdapters(): AppPorts {
  return {
    clock: { now: () => new Date(), today: () => todayLocal() },
    random: { next: () => Math.random() },
    vocabulary: {
      getStudyWords: (language, level, translationLanguage) =>
        vocabularyService.getStudyWords(
          language,
          level as LanguageLevel | 'ALL',
          translationLanguage,
        ),
      countByLevel: (language, translationLanguage) =>
        vocabularyService.countByLevel(language, translationLanguage),
    },
    seenWords: {
      loadSeenWords,
      saveSeenWords,
      clearSeenWords: resetSeenWords,
    },
    progress: {
      load: loadProgress,
      save: saveProgress,
      replace: replaceProgress,
    },
    reviewLog: {
      log: (wordId, rating, at, language) => logReview(wordId, rating, at, language),
      loadAll: loadReviewEvents,
    },
    quizSessions: {
      save: saveQuizSession,
      load: loadQuizSessions,
    },
    flashcardPreferences: {
      load: loadFlashcardPreferences,
      save: saveFlashcardPreferences,
    },
    planner: {
      loadSettings: loadPlannerSettings,
      saveSettings: savePlannerSettings,
      loadDays: loadStudyDays,
      recordActivity: recordStudyActivity,
    },
    firstUse: { load: loadFirstUseAt },
    profile: { loadName: loadProfileName, saveName: saveProfileName },
    library: {
      loadCustomWords,
      addCustomWords,
      loadFavorites,
      saveFavorite,
      addDictionaryFavorite,
      removeDictionaryFavorite,
    },
    dictionary: {
      getStudyWords: (language, level, translationLanguage, excludeIds) =>
        vocabularyService.getStudyWords(
          language,
          level as LanguageLevel | 'ALL',
          translationLanguage,
          excludeIds,
        ),
      countByLevel: (language, translationLanguage) =>
        vocabularyService.countByLevel(language, translationLanguage),
      getWordById: async (id, translationLanguage) =>
        (await vocabularyService.getWordById(id, translationLanguage)) ?? undefined,
      loadLevels: async (language) =>
        (await loadDictionaryLevels(language)) as Record<string, LanguageLevel>,
      loadSlang: loadDictionarySlangEntries,
      loadStatus: loadDictionaryInstallStatus,
      estimateSize: estimateDictionarySize,
      install: (language) => startDictionaryInstall(language),
      remove: removeDictionary,
      installState: getDictionaryInstallState,
      subscribeInstall: subscribeDictionaryInstall,
      search: searchDictionaryEntries,
      suggest: suggestDictionaryEntries,
    },
    listening: {
      load: loadListeningResources,
      save: saveListeningResource,
      remove: removeListeningResource,
      create: newListeningResource,
    },
    slang: {
      load: loadSlangEntries,
      save: saveSlangEntry,
      remove: removeSlangEntry,
      create: newSlangEntry,
    },
    userData: {
      serialize: () => serializeUserData(),
      parse: parseUserData,
      importData: importUserData,
    },
    language: {
      getSetting: async (key) => (await db.settings.get(key))?.value,
      getAllSettings: () => db.settings.toArray(),
      setSetting: async (key, value) => {
        await db.settings.put({ key, value })
      },
      migrateLegacyData: migrateLegacyLanguageData,
    },
    speech: {
      isSupported: speechSupported,
      hasVoice: (bcp47) =>
        speechSupported() && findVoice(window.speechSynthesis.getVoices(), bcp47) !== null,
      speak: (text, bcp47, rate) => {
        if (!speechSupported()) return
        const voice = findVoice(window.speechSynthesis.getVoices(), bcp47)
        if (!voice) return
        const utterance = new SpeechSynthesisUtterance(text)
        utterance.voice = voice
        utterance.lang = bcp47
        utterance.rate = rate
        speakUtterance(window.speechSynthesis, utterance)
      },
      onVoicesChanged: (listener) => {
        if (!speechSupported()) return () => undefined
        window.speechSynthesis.addEventListener('voiceschanged', listener)
        return () => window.speechSynthesis.removeEventListener('voiceschanged', listener)
      },
    },
    strokes: {
      load: loadStrokeData,
    },
  }
}
