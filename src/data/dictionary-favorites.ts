import type { VocabularyItem } from '../domain/vocabulary'
import type { WiktionaryEntry } from '../domain/wiktionary'
import { db } from './db'

function registerFor(entry: WiktionaryEntry): VocabularyItem['register'] {
  const tags = entry.tags.map((tag) => tag.toLocaleLowerCase('pt-BR'))
  if (tags.some((tag) => ['argot', 'familiar', 'slang'].includes(tag))) return 'slang'
  if (tags.some((tag) => ['informal', 'colloquial'].includes(tag))) return 'informal'
  return 'neutral'
}

export async function addDictionaryFavorite(
  entry: WiktionaryEntry,
): Promise<VocabularyItem> {
  const word: VocabularyItem = {
    id: entry.id,
    language: 'fr',
    lemma: entry.word,
    partOfSpeech: entry.partOfSpeech,
    gender:
      entry.gender === 'masculine' || entry.gender === 'feminine'
        ? entry.gender
        : undefined,
    ipa: entry.ipa,
    translations: entry.translations,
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
