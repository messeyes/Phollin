import { useCallback, useEffect, useRef, useState } from 'react'
import type { LocalDate } from '../../domain/dates'
import {
  initialProgress,
  schedule,
  type ReviewProgress,
  type ReviewRating,
} from '../../domain/review'
import { loadProgress, replaceProgress, saveProgress } from '../../infrastructure/storage/progress-store'

export function useProgress() {
  const [progress, setProgress] = useState<Map<string, ReviewProgress>>(new Map())
  const [ready, setReady] = useState(false)
  const progressRef = useRef(progress)

  useEffect(() => {
    let active = true

    loadProgress().then((loaded) => {
      if (!active) return

      progressRef.current = loaded
      setProgress(loaded)
      setReady(true)
    })

    return () => {
      active = false
    }
  }, [])

  const record = useCallback((itemId: string, rating: ReviewRating, today: LocalDate) => {
    const current = progressRef.current.get(itemId) ?? initialProgress(itemId)
    const next = schedule(current, rating, today)

    progressRef.current = new Map(progressRef.current).set(itemId, next)
    setProgress(progressRef.current)
    void saveProgress(next)
  }, [])

  const replaceAll = useCallback(async (next: readonly ReviewProgress[]) => {
    const map = new Map(next.map((item) => [item.id, item]))
    progressRef.current = map
    setProgress(map)
    await replaceProgress(next)
  }, [])

  return { progress, ready, record, replaceAll }
}
