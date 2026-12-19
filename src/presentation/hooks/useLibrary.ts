import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useServices } from '../../app/ServicesContext'
import type { TranslationLanguage, VocabularyItem } from '../../domain/vocabulary'
import type { WiktionaryEntry } from '../../domain/wiktionary'

function mergeVocabulary(
  base: readonly VocabularyItem[],
  custom: readonly VocabularyItem[],
): VocabularyItem[] {
  const byId = new Map(base.map((item) => [item.id, item]))
  for (const item of custom) byId.set(item.id, item)
  return [...byId.values()]
}

export function useLibrary() {
  const { library } = useServices()
  const [customWords, setCustomWords] = useState<VocabularyItem[]>([])
  const [favorites, setFavorites] = useState<ReadonlySet<string>>(new Set())
  const [ready, setReady] = useState(false)
  const favoritesRef = useRef(favorites)

  useEffect(() => {
    let active = true

    library.loadLibrary().then(({ customWords: words, favorites: saved }) => {
      if (!active) return

      favoritesRef.current = saved
      setCustomWords(words)
      setFavorites(saved)
      setReady(true)
    })

    return () => {
      active = false
    }
  }, [library])

  const addWords = useCallback(async (words: readonly VocabularyItem[]) => {
    await library.addWords(words)
    setCustomWords((current) => mergeVocabulary(current, words))
  }, [library])

  const toggleFavorite = useCallback((id: string) => {
    const current = favoritesRef.current
    const next = new Set(current)
    const favorite = !next.has(id)

    if (favorite) next.add(id)
    else next.delete(id)

    favoritesRef.current = next
    setFavorites(next)
    void library.toggleFavorite(id, current)
  }, [library])

  const toggleDictionaryFavorite = useCallback(async (
    entry: WiktionaryEntry,
    translationLanguage: TranslationLanguage = 'pt',
  ) => {
    const next = new Set(favoritesRef.current)

    if (next.has(entry.id)) {
      await library.removeDictionaryFavorite(entry.id)
      next.delete(entry.id)
      favoritesRef.current = next
      setFavorites(next)
      setCustomWords((current) => current.filter((word) => word.id !== entry.id))
      return
    }

    const word = await library.toggleDictionaryFavorite(entry, translationLanguage)
    next.add(entry.id)
    favoritesRef.current = next
    setFavorites(next)
    setCustomWords((current) => mergeVocabulary(current, [word]))
  }, [library])

  const vocabulary = useMemo(() => mergeVocabulary([], customWords), [customWords])

  return { vocabulary, favorites, ready, addWords, toggleFavorite, toggleDictionaryFavorite }
}
