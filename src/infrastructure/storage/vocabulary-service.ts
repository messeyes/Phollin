import type {
  Language,
  LanguageLevel,
  Level,
  PartOfSpeech,
  PtOrigin,
  Register,
  TranslationLanguage,
  VocabularyItem,
  VocabularyLevel,
} from '../../domain/vocabulary'
import { UNLEVELED_LEVEL } from '../../domain/vocabulary'
import type { DictionaryEntryRow, WiktionaryEntry } from '../../domain/wiktionary'
import { LANGUAGES, type LanguageCode } from '../../domain/language/config'
import { db } from './db'
import { loadDictionaryLevels } from './dictionary-store'

type LevelCounts = Record<string, number>

function isLanguageLevel(value: unknown, language: LanguageCode): value is LanguageLevel {
  return (
    typeof value === 'string' &&
    (LANGUAGES[language].levels as readonly string[]).includes(value)
  )
}

function registerFor(entry: WiktionaryEntry): Register {
  const tags = entry.tags.map((tag) => tag.toLocaleLowerCase('pt-BR'))
  if (tags.some((tag) => ['argot', 'familiar', 'slang'].includes(tag))) return 'slang'
  if (tags.some((tag) => ['informal', 'colloquial'].includes(tag))) return 'informal'
  return 'neutral'
}

function articleFor(
  language: Language,
  partOfSpeech: PartOfSpeech,
  gender: 'masculine' | 'feminine' | undefined,
  word: string,
): string | undefined {
  if (language !== 'fr' || partOfSpeech !== 'NOUN' || !gender) return undefined
  const first = word.trim().charAt(0).toLocaleLowerCase('fr')
  if (/[aeiouyàâäéèêëîïôöùûüh]/.test(first)) return "l'"
  return gender === 'feminine' ? 'la' : 'le'
}

function clean(values: readonly string[] | undefined): string[] {
  return (values ?? []).map((value) => value.trim()).filter((value) => value !== '')
}

function ptGlosses(entry: WiktionaryEntry): string[] {
  const glossary = clean(entry.glossaryPt)
  if (glossary.length > 0) return glossary
  return clean(entry.translations.length > 0 ? entry.translations : entry.translation ? [entry.translation] : [])
}

function enGlosses(entry: WiktionaryEntry): string[] {
  return clean(entry.glossaryEn)
}

function translationsFor(entry: WiktionaryEntry, language: TranslationLanguage): string[] {
  return language === 'pt' ? ptGlosses(entry) : enGlosses(entry)
}

function resolveTranslation(
  language: LanguageCode,
  translationLanguage: TranslationLanguage | undefined,
): TranslationLanguage {
  const config = LANGUAGES[language]
  if (translationLanguage && config.translationLanguages.includes(translationLanguage)) {
    return translationLanguage
  }
  return config.defaultTranslationLanguage
}

function resolveLevel(
  entry: DictionaryEntryRow,
  index: Record<string, LanguageLevel>,
  language: LanguageCode,
): VocabularyLevel {
  if (isLanguageLevel(entry.level, language)) return entry.level
  const indexed = index[entry.id]
  return isLanguageLevel(indexed, language) ? indexed : UNLEVELED_LEVEL
}

function surfaceKey(item: VocabularyItem): string {
  const article = item.article
    ? `${item.article}${item.article.endsWith("'") ? '' : ' '}`
    : ''
  return `${article}${item.lemma}`.toLocaleLowerCase(item.language)
}

function toVocabularyItem(
  entry: WiktionaryEntry,
  level: VocabularyLevel = UNLEVELED_LEVEL,
  language: LanguageCode = entry.language ?? 'fr',
  translationLanguage: TranslationLanguage = LANGUAGES[language].defaultTranslationLanguage,
): VocabularyItem {
  const gender =
    entry.gender === 'masculine' || entry.gender === 'feminine' ? entry.gender : undefined
  const partOfSpeech: PartOfSpeech = entry.partOfSpeech
  const article = articleFor(language, partOfSpeech, gender, entry.word)

  return {
    id: entry.id,
    language,
    lemma: entry.word,
    partOfSpeech,
    ...(article ? { article } : {}),
    ...(gender ? { gender } : {}),
    ...(entry.ipa ? { ipa: entry.ipa } : {}),
    ...(entry.reading ? { reading: entry.reading } : {}),
    ...(entry.romanization ? { romanization: entry.romanization } : {}),
    ...(entry.ptOrigin ? { ptOrigin: entry.ptOrigin as PtOrigin } : {}),
    translations: translationsFor(entry, translationLanguage),
    translationLanguage,
    ...(entry.example ? { example: entry.example } : {}),
    ...(entry.exampleTranslation ? { exampleTranslation: entry.exampleTranslation } : {}),
    register: registerFor(entry),
    level,
    theme: entry.categories?.[0] ?? 'dicionario',
    source: 'wiktionary',
  }
}

async function getStudyWords(
  language: LanguageCode,
  level?: LanguageLevel | 'ALL',
  translationLanguage?: TranslationLanguage,
  excludeIds?: Iterable<string>,
): Promise<VocabularyItem[]>
async function getStudyWords(
  level?: Level | 'ALL',
  excludeIds?: Iterable<string>,
): Promise<VocabularyItem[]>
async function getStudyWords(
  first: LanguageCode | Level | 'ALL' = 'ALL',
  second?: (Level | 'ALL') | Iterable<string>,
  third?: TranslationLanguage,
  fourth?: Iterable<string>,
): Promise<VocabularyItem[]> {
  const isLanguage = first === 'fr' || first === 'en' || first === 'ja'
  const language: LanguageCode = isLanguage ? first : 'fr'
  const level = isLanguage ? ((second as Level | 'ALL' | undefined) ?? 'ALL') : first
  const translationLanguage = third
  const excludeIds = isLanguage ? fourth : (second as Iterable<string> | undefined)
  const resolvedLanguage = resolveTranslation(language, translationLanguage)
  if (level !== 'ALL' && !isLanguageLevel(level, language)) return []

  const levels = await loadDictionaryLevels(language) as Record<string, LanguageLevel>
  const excluded = new Set(excludeIds ?? [])

  let rows: DictionaryEntryRow[]
  if (level === 'ALL') {
    rows = (await db.dictionaryEntries.toArray()).filter(
      (row) => (row.language ?? 'fr') === language,
    )
  } else {
    const byId = new Map<string, DictionaryEntryRow>()
    const indexed = await db.dictionaryEntries.where('level').equals(level).toArray()
    for (const row of indexed) {
      if ((row.language ?? 'fr') === language) byId.set(row.id, row)
    }

    const mapIds = Object.entries(levels)
      .filter(([, value]) => value === level)
      .map(([id]) => id)
      .filter((id) => !byId.has(id))
    if (mapIds.length > 0) {
      const extras = await db.dictionaryEntries.bulkGet(mapIds)
      extras.forEach((row, position) => {
        if (row && (row.language ?? 'fr') === language) byId.set(mapIds[position], row)
      })
    }
    rows = [...byId.values()]
  }

  const words: VocabularyItem[] = []
  const surfaces = new Set<string>()
  for (const row of rows) {
    if (excluded.has(row.id)) continue
    const item = toVocabularyItem(row, resolveLevel(row, levels, language), language, resolvedLanguage)
    if (item.translations.length === 0) continue
    const key = surfaceKey(item)
    if (surfaces.has(key)) continue
    surfaces.add(key)
    words.push(item)
  }
  return words
}

async function countByLevel(
  language: LanguageCode = 'fr',
  translationLanguage?: TranslationLanguage,
): Promise<LevelCounts> {
  const counts: LevelCounts = {}
  for (const level of LANGUAGES[language].levels) {
    counts[level] = 0
  }
  for (const level of LANGUAGES[language].levels) {
    counts[level] = (await getStudyWords(language, level, translationLanguage)).length
  }
  return counts
}

async function getWordById(
  id: string,
  translationLanguage?: TranslationLanguage,
): Promise<VocabularyItem | null> {
  const row = await db.dictionaryEntries.get(id)
  if (!row) return null
  const language = (row.language ?? 'fr') as LanguageCode
  const resolved = resolveTranslation(language, translationLanguage)
  const levels = await loadDictionaryLevels(language) as Record<string, LanguageLevel>
  const item = toVocabularyItem(row, resolveLevel(row, levels, language), language, resolved)
  return item.translations.length > 0 ? item : null
}

export const vocabularyService = { getStudyWords, countByLevel, getWordById }
