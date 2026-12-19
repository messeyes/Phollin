import type { TranslationLanguage, VocabularyItem } from '../../domain/vocabulary'
import type { WiktionaryEntry } from '../../domain/wiktionary'
import { db } from './db'

function registerFor(entry: WiktionaryEntry): VocabularyItem['register'] {
  const tags = entry.tags.map((tag) => tag.toLocaleLowerCase('pt-BR'))
  if (tags.some((tag) => ['argot', 'familiar', 'slang'].includes(tag))) return 'slang'
  if (tags.some((tag) => ['informal', 'colloquial'].includes(tag))) return 'informal'
  return 'neutral'
}

function glossesFor(entry: WiktionaryEntry, translationLanguage: TranslationLanguage): string[] {
  const language = entry.language ?? 'fr'
  if (translationLanguage === 'pt') {
    if (entry.glossaryPt && entry.glossaryPt.length > 0) return entry.glossaryPt
    if (language === 'fr') {
      return entry.translations.length > 0
        ? entry.translations
        : entry.translation
          ? [entry.translation]
          : []
    }
    return []
  }
  return entry.glossaryEn ?? []
}

export async function addDictionaryFavorite(
  entry: WiktionaryEntry,
  translationLanguage: TranslationLanguage = 'pt',
): Promise<VocabularyItem> {
  const language = entry.language ?? 'fr'
  const word: VocabularyItem = {
    id: entry.id,
    language,
    lemma: entry.word,
    partOfSpeech: entry.partOfSpeech,
    gender:
      entry.gender === 'masculine' || entry.gender === 'feminine'
        ? entry.gender
        : undefined,
    ipa: entry.ipa,
    ...(entry.reading ? { reading: entry.reading } : {}),
    ...(entry.romanization ? { romanization: entry.romanization } : {}),
    ...(entry.ptOrigin ? { ptOrigin: entry.ptOrigin } : {}),
    translations: glossesFor(entry, translationLanguage),
    translationLanguage,
    example: entry.example,
    exampleTranslation: entry.exampleTranslation,
    register: registerFor(entry),
    level: 'PERSONAL',
    theme: 'personalizado',
    source: 'wiktionary',
  }

  await db.transaction('rw', db.customWords, db.favorites, async () => {
    await db.customWords.put(word)
    await db.favorites.put({ id: entry.id })
  })

  return word
}

export async function removeDictionaryFavorite(id: string): Promise<void> {
  await db.transaction('rw', db.customWords, db.favorites, async () => {
    await db.customWords.delete(id)
    await db.favorites.delete(id)
  })
}
