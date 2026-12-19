import type { TranslationLanguage, VocabularyItem } from '../../domain/vocabulary'
import type { WiktionaryEntry } from '../../domain/wiktionary'
import type { AppPorts } from '../ports'

export function createLibraryUseCases(ports: AppPorts) {
  const library = ports.library

  async function loadLibrary() {
    const [customWords, favorites] = await Promise.all([
      library.loadCustomWords(),
      library.loadFavorites(),
    ])
    return { customWords, favorites }
  }

  async function addWords(words: readonly VocabularyItem[]) {
    await library.addCustomWords(words)
  }

  async function toggleFavorite(id: string, current: ReadonlySet<string>) {
    const favorite = !current.has(id)
    await library.saveFavorite(id, favorite)
    return favorite
  }

  async function toggleDictionaryFavorite(
    entry: WiktionaryEntry,
    translationLanguage: TranslationLanguage,
  ) {
    return library.addDictionaryFavorite(entry, translationLanguage)
  }

  async function removeDictionaryFavorite(id: string) {
    await library.removeDictionaryFavorite(id)
  }

  return {
    loadLibrary,
    addWords,
    toggleFavorite,
    toggleDictionaryFavorite,
    removeDictionaryFavorite,
  }
}
