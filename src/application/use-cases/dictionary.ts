import type { DictionarySearchOptions } from '../../domain/dictionary/package'
import type { LanguageCode } from '../../domain/language/config'
import type { Level, TranslationLanguage } from '../../domain/vocabulary'
import type { AppPorts } from '../ports'

export function createDictionaryUseCases(ports: AppPorts) {
  const dictionary = ports.dictionary

  const search = (options: DictionarySearchOptions) => dictionary.search(options)
  const suggest = (query: string, limit: number, language: LanguageCode) =>
    dictionary.suggest(query, limit, language)
  const searchForStudy = (
    language: LanguageCode,
    level: Level | 'ALL',
    translationLanguage: TranslationLanguage,
    excludeIds?: Iterable<string>,
  ) => dictionary.getStudyWords(language, level, translationLanguage, excludeIds)
  const countByLevel = (language: LanguageCode, translationLanguage: TranslationLanguage) =>
    dictionary.countByLevel(language, translationLanguage)
  const estimateSize = (language: LanguageCode) => dictionary.estimateSize(language)
  const loadStatus = (language: LanguageCode) => dictionary.loadStatus(language)
  const loadSlang = (language: LanguageCode) => dictionary.loadSlang(language)
  const install = (language: LanguageCode) => dictionary.install(language)
  const remove = (language: LanguageCode) => dictionary.remove(language)

  return {
    search,
    suggest,
    searchForStudy,
    countByLevel,
    estimateSize,
    loadStatus,
    loadSlang,
    install,
    remove,
    installState: (language: LanguageCode) => dictionary.installState(language),
    subscribeInstall: dictionary.subscribeInstall,
  }
}
