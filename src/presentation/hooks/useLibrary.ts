import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { TranslationLanguage, VocabularyItem } from '../../domain/vocabulary'
import type { WiktionaryEntry } from '../../domain/wiktionary'
import { addDictionaryFavorite, removeDictionaryFavorite } from '../../infrastructure/storage/dictionary-favorites'
import { mergeVocabulary } from '../../infrastructure/storage/custom-vocabulary'
import {
  addCustomWords,
  loadCustomWords,
  loadFavorites,
  saveFavorite,
} from '../../infrastructure/storage/vocabulary-store'

export function useLibrary() {
  const [customWords, setCustomWords] = useState<VocabularyItem[]>([])
  const [favorites, setFavorites] = useState<ReadonlySet<string>>(new Set())
  const [ready, setReady] = useState(false)
  const favoritesRef = useRef(favorites)

  useEffect(() => {
    let active = true

    Promise.all([loadCustomWords(), loadFavorites()]).then(([words, saved]) => {
      if (!active) return

      favoritesRef.current = saved
      setCustomWords(words)
      setFavorites(saved)
      setReady(true)
    })

    return () => {
      active = false
    }
  }, [])

  const addWords = useCallback(async (words: readonly VocabularyItem[]) => {
    await addCustomWords(words)
    setCustomWords((current) => mergeVocabulary(current, words))
  }, [])

  const toggleFavorite = useCallback((id: string) => {
    const next = new Set(favoritesRef.current)
    const favorite = !next.has(id)

    if (favorite) next.add(id)
    else next.delete(id)

    favoritesRef.current = next
    setFavorites(next)
    void saveFavorite(id, favorite)
  }, [])

  const toggleDictionaryFavorite = useCallback(async (
    entry: WiktionaryEntry,
    translationLanguage: TranslationLanguage = 'pt',
  ) => {
    const next = new Set(favoritesRef.current)

    if (next.has(entry.id)) {
      await removeDictionaryFavorite(entry.id)
      next.delete(entry.id)
      favoritesRef.current = next
      setFavorites(next)
      setCustomWords((current) => current.filter((word) => word.id !== entry.id))
      return
    }

    const word = await addDictionaryFavorite(entry, translationLanguage)
    next.add(entry.id)
    favoritesRef.current = next
    setFavorites(next)
    setCustomWords((current) => mergeVocabulary(current, [word]))
  }, [])

  const vocabulary = useMemo(() => mergeVocabulary([], customWords), [customWords])

  return { vocabulary, favorites, ready, addWords, toggleFavorite, toggleDictionaryFavorite }
}
