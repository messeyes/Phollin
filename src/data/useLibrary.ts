import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { VocabularyItem } from '../domain/vocabulary'
import { mergeVocabulary } from './custom-vocabulary'
import { VOCABULARY } from './vocabulary'
import {
  addCustomWords,
  loadCustomWords,
  loadFavorites,
  saveFavorite,
} from './vocabulary-store'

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

  const vocabulary = useMemo(() => mergeVocabulary(VOCABULARY, customWords), [customWords])

  return { vocabulary, favorites, ready, addWords, toggleFavorite }
}
