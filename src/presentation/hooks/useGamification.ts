import { useCallback, useEffect, useState } from 'react'
import { useServices } from '../../app/useServices'
import type { ReviewEvent } from '../../domain/review'
import { useLanguage } from '../language/useLanguage'
import { levelForXp, streakForLanguage, type XpLevel, type XpState } from '../../domain/japanese/gamification'

export interface GamificationView {
  ready: boolean
  xp: XpState
  level: XpLevel
  streak: number
}

export function useGamification() {
  const { gamification, ports, rhythm } = useServices()
  const { preferences } = useLanguage()
  const [xp, setXp] = useState<XpState>(() => gamification.empty())
  const [events, setEvents] = useState<ReviewEvent[]>([])
  const [ready, setReady] = useState(false)

  const reload = useCallback(async () => {
    const [state, loadedEvents] = await Promise.all([
      gamification.loadXp('ja'),
      rhythm.loadEvents(),
    ])
    setXp(state)
    setEvents(loadedEvents)
    setReady(true)
  }, [gamification, rhythm])

  useEffect(() => {
    let active = true
    Promise.all([gamification.loadXp('ja'), rhythm.loadEvents()])
      .then(([state, loadedEvents]) => {
        if (!active) return
        setXp(state)
        setEvents(loadedEvents)
        setReady(true)
      })
      .catch(() => {
        if (active) setReady(true)
      })
    return () => {
      active = false
    }
  }, [gamification, rhythm])

  const award = useCallback(
    async (action: Parameters<typeof gamification.award>[0], immediate = true) => {
      const next = await gamification.award(action, 'ja')
      setXp(next)
      if (immediate) await reload()
      return next
    },
    [gamification, reload],
  )

  const view: GamificationView = {
    ready,
    xp,
    level: levelForXp(xp.xp),
    streak: streakForLanguage(events, ports.clock.today(), 'ja'),
  }

  return {
    ...view,
    visible: preferences.showGamification,
    award,
    reload,
  }
}
