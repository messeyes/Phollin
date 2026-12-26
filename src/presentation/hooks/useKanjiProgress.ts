import { useCallback, useEffect, useState } from 'react'
import { useServices } from '../../app/useServices'
import {
  emptyKanjiProgress,
  markKanjiList,
  markKanjiStatus,
  type KanjiProgressState,
  type StoredKanjiStatus,
} from '../../domain/japanese/kanji-progress'

export function useKanjiProgress() {
  const { kanji: kanjiService } = useServices()
  const [state, setState] = useState<KanjiProgressState>(emptyKanjiProgress)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let active = true
    kanjiService
      .loadProgress()
      .then((loaded) => {
        if (!active) return
        setState(loaded)
        setReady(true)
      })
      .catch(() => {
        if (active) setReady(true)
      })
    return () => {
      active = false
    }
  }, [kanjiService])

  const mark = useCallback(
    (kanji: string, status: StoredKanjiStatus) => {
      setState((current) => {
        const next = markKanjiStatus(current, kanji, status)
        if (next !== current) void kanjiService.saveProgress(next).catch(() => undefined)
        return next
      })
    },
    [kanjiService],
  )

  const markMany = useCallback(
    (kanji: readonly string[], status: StoredKanjiStatus) => {
      setState((current) => {
        const next = markKanjiList(current, kanji, status)
        if (next !== current) void kanjiService.saveProgress(next).catch(() => undefined)
        return next
      })
    },
    [kanjiService],
  )

  return { state, ready, mark, markMany }
}
