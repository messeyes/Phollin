import type { DictionaryInstallState, DictionaryInstallStatus, DictionarySearchOptions, DictionarySearchResult } from '../domain/dictionary/package'
import type { LocalDate } from '../domain/dates'
import type { LanguageCode } from '../domain/language/config'
import type { ListeningResource } from '../domain/listening'
import type { PlannerSettings, StudyDay } from '../domain/study-plan/planner'
import type { FlashcardPreferences } from '../domain/study/preferences'
import type { QuizSessionRecord } from '../domain/quiz'
import type { ReviewEvent, ReviewProgress, ReviewRating } from '../domain/review'
import type { SlangEntry } from '../domain/slang'
import type { StrokeData } from '../domain/japanese/strokes'
import type { UserDataImportResult } from '../domain/user-data'
import type { SeenContext } from '../domain/study/selection'
import type { LanguageLevel, Level, TranslationLanguage, VocabularyItem } from '../domain/vocabulary'
import type { WiktionaryEntry } from '../domain/wiktionary'

interface ClockPort {
  now(): Date
  today(): LocalDate
}

interface RandomPort {
  next(): number
}

interface VocabularyPort {
  getStudyWords(
    language: LanguageCode,
    level: Level | 'ALL',
    translationLanguage: TranslationLanguage,
  ): Promise<VocabularyItem[]>
  countByLevel(
    language: LanguageCode,
    translationLanguage: TranslationLanguage,
  ): Promise<Record<string, number>>
}

interface SeenWordsPort {
  loadSeenWords(
    context: SeenContext,
    filter: string,
    language: LanguageCode,
  ): Promise<Map<string, number>>
  saveSeenWords(
    context: SeenContext,
    filter: string,
    seen: ReadonlyMap<string, number>,
    language: LanguageCode,
  ): Promise<void>
  clearSeenWords(context: SeenContext, filter: string, language: LanguageCode): Promise<void>
}

interface ProgressPort {
  load(): Promise<Map<string, ReviewProgress>>
  save(progress: ReviewProgress): Promise<void>
  replace(progress: readonly ReviewProgress[]): Promise<void>
}

interface ReviewLogPort {
  log(
    wordId: string,
    rating: ReviewRating,
    at: Date,
    language: LanguageCode,
  ): Promise<void>
  loadAll(): Promise<ReviewEvent[]>
}

interface QuizSessionPort {
  save(record: Omit<QuizSessionRecord, 'id'>): Promise<number>
  load(language?: LanguageCode): Promise<QuizSessionRecord[]>
}

interface FlashcardPreferencesPort {
  load(language: LanguageCode): Promise<FlashcardPreferences>
  save(preferences: FlashcardPreferences, language: LanguageCode): Promise<void>
}

interface PlannerPort {
  loadSettings(): Promise<PlannerSettings>
  saveSettings(settings: PlannerSettings): Promise<void>
  loadDays(): Promise<StudyDay[]>
  recordActivity(date: LocalDate, goal?: number): Promise<void>
}

interface FirstUsePort {
  load(): Promise<LocalDate>
}

interface ProfilePort {
  loadName(): Promise<string>
  saveName(name: string): Promise<void>
}

interface LibraryPort {
  loadCustomWords(): Promise<VocabularyItem[]>
  addCustomWords(words: readonly VocabularyItem[]): Promise<void>
  loadFavorites(): Promise<Set<string>>
  saveFavorite(id: string, favorite: boolean): Promise<void>
  addDictionaryFavorite(
    entry: WiktionaryEntry,
    translationLanguage: TranslationLanguage,
  ): Promise<VocabularyItem>
  removeDictionaryFavorite(id: string): Promise<void>
}

interface DictionaryPort {
  getStudyWords(
    language: LanguageCode,
    level: Level | 'ALL',
    translationLanguage: TranslationLanguage,
    excludeIds?: Iterable<string>,
  ): Promise<VocabularyItem[]>
  countByLevel(
    language: LanguageCode,
    translationLanguage: TranslationLanguage,
  ): Promise<Record<string, number>>
  getWordById(id: string, translationLanguage?: TranslationLanguage): Promise<VocabularyItem | undefined>
  loadLevels(language: LanguageCode): Promise<Record<string, LanguageLevel>>
  loadSlang(language: LanguageCode): Promise<WiktionaryEntry[]>
  loadStatus(language: LanguageCode): Promise<DictionaryInstallStatus>
  estimateSize(language: LanguageCode): Promise<number>
  install(language: LanguageCode): Promise<void>
  remove(language: LanguageCode): Promise<void>
  installState(language: LanguageCode): DictionaryInstallState
  subscribeInstall(listener: () => void): () => void
  search(options: DictionarySearchOptions): Promise<DictionarySearchResult>
  suggest(query: string, limit: number, language: LanguageCode): Promise<string[]>
}

interface ListeningPort {
  load(language: LanguageCode): Promise<ListeningResource[]>
  save(resource: ListeningResource): Promise<void>
  remove(id: string): Promise<void>
  create(language: LanguageCode): ListeningResource
}

interface SlangPort {
  load(language: LanguageCode): Promise<SlangEntry[]>
  save(entry: SlangEntry): Promise<void>
  remove(id: string): Promise<void>
  create(language: LanguageCode): SlangEntry
}

interface UserDataPort {
  serialize(): Promise<string>
  parse(text: string): UserDataImportResult
  importData(text: string): Promise<UserDataImportResult>
}

interface LanguageStoragePort {
  getSetting(key: string): Promise<unknown>
  getAllSettings(): Promise<Array<{ key: string; value: unknown }>>
  setSetting(key: string, value: unknown): Promise<void>
  migrateLegacyData(): Promise<void>
}

interface SpeechPort {
  isSupported(): boolean
  hasVoice(bcp47: string): boolean
  speak(text: string, bcp47: string, rate: number): void
  onVoicesChanged(listener: () => void): () => void
}

interface StrokeDataPort {
  load(character: string): Promise<StrokeData | null>
}

export interface AppPorts {
  clock: ClockPort
  random: RandomPort
  vocabulary: VocabularyPort
  seenWords: SeenWordsPort
  progress: ProgressPort
  reviewLog: ReviewLogPort
  quizSessions: QuizSessionPort
  flashcardPreferences: FlashcardPreferencesPort
  planner: PlannerPort
  firstUse: FirstUsePort
  profile: ProfilePort
  library: LibraryPort
  dictionary: DictionaryPort
  listening: ListeningPort
  slang: SlangPort
  userData: UserDataPort
  language: LanguageStoragePort
  speech: SpeechPort
  strokes: StrokeDataPort
}

