import type { LanguageCode } from '../../domain/language/config'
import type { LanguageLevel, TranslationLanguage, VocabularyItem } from '../../domain/vocabulary'
import { LANGUAGES } from '../../domain/language/config'
import type { AppPorts } from '../ports'

export interface LevelProgressEntry {
  level: LanguageLevel
  started: number
  total: number
  percent: number
}

export interface ProfileProgress {
  events: Awaited<ReturnType<AppPorts['reviewLog']['loadAll']>>
  name: string
  levels: LevelProgressEntry[]
}

export function buildLevelProgress(
  levels: readonly LanguageLevel[],
  totals: Record<string, number>,
  wordsByLevel: Array<{ level: LanguageLevel; words: readonly VocabularyItem[] }>,
  respondedIds: ReadonlySet<string>,
): LevelProgressEntry[] {
  return levels.map((level) => {
    const total = totals[level] ?? 0
    const words = wordsByLevel.find((entry) => entry.level === level)?.words ?? []
    const responded = words.reduce(
      (count, word) => count + (respondedIds.has(word.id) ? 1 : 0),
      0,
    )
    const started = Math.min(responded, total)
    const percent =
      total === 0
        ? 0
        : Math.min(100, Math.max(started > 0 ? 2 : 0, Math.round((started / total) * 100)))
    return { level, started, total, percent }
  })
}

export function createProfileUseCases(ports: AppPorts) {
  async function loadProfileData(language: LanguageCode, translationLanguage: TranslationLanguage): Promise<{
    events: ProfileProgress['events']
    name: string
    levels: LevelProgressEntry[]
  }> {
    const [events, name] = await Promise.all([
      ports.reviewLog.loadAll(),
      ports.profile.loadName(),
    ])
    const totals = await ports.dictionary.countByLevel(language, translationLanguage)
    const wordsByLevel = await Promise.all(
      LANGUAGES[language].levels.map(async (level) => ({
        level,
        words: await ports.vocabulary.getStudyWords(language, level, translationLanguage),
      })),
    )
    const respondedIds = new Set(
      [...(await ports.progress.load()).keys()],
    )
    return {
      events,
      name,
      levels: buildLevelProgress(
        LANGUAGES[language].levels,
        totals,
        wordsByLevel,
        respondedIds,
      ),
    }
  }

  async function saveName(name: string): Promise<void> {
    await ports.profile.saveName(name)
  }

  return { loadProfileData, saveName }
}
