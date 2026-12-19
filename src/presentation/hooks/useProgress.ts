import { useCallback, useEffect, useRef, useState } from 'react'
import { useServices } from '../../app/ServicesContext'
import type { LocalDate } from '../../domain/dates'
import type { LanguageCode } from '../../domain/language/config'
import {
  initialProgress,
  schedule,
  type ReviewProgress,
  type ReviewRating,
} from '../../domain/review'

export function useProgress() {
  const { ports, study } = useServices()
  const [progress, setProgress] = useState<Map<string, ReviewProgress>>(new Map())
  const [ready, setReady] = useState(false)
  const progressRef = useRef(progress)

  useEffect(() => {
    let active = true

    ports.progress.load().then((loaded) => {
      if (!active) return

      progressRef.current = loaded
      setProgress(loaded)
      setReady(true)
    })

    return () => {
      active = false
    }
  }, [ports])

  const record = useCallback(
    (
      itemId: string,
      rating: ReviewRating,
      today: LocalDate,
      language: LanguageCode = 'fr',
      at: Date = new Date(),
    ) => {
      const current = progressRef.current
      const updated = schedule(
        current.get(itemId) ?? initialProgress(itemId),
        rating,
        today,
      )
      const next = new Map(current).set(itemId, updated)
      progressRef.current = next
      setProgress(next)
      void study.recordReview({
        progress: current,
        itemId,
        rating,
        today,
        language,
        at,
      })
    },
    [study],
  )

  const replaceAll = useCallback(async (next: readonly ReviewProgress[]) => {
    const map = new Map(next.map((item) => [item.id, item]))
    progressRef.current = map
    setProgress(map)
    await ports.progress.replace(next)
  }, [ports])

  return { progress, ready, record, replaceAll }
}
