import { useCallback, useEffect, useState } from 'react'
import { useServices } from '../../app/ServicesContext'
import {
  DEFAULT_DAILY_GOAL,
  DEFAULT_STUDY_WEEKDAYS,
  type PlannerSettings,
  type StudyDay,
} from '../../domain/study-plan/planner'

export function usePlanner() {
  const { preferences } = useServices()
  const [settings, setSettings] = useState<PlannerSettings>({
    dailyGoal: DEFAULT_DAILY_GOAL,
    studyWeekdays: [...DEFAULT_STUDY_WEEKDAYS],
  })
  const [days, setDays] = useState<StudyDay[]>([])
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let active = true

    preferences.loadPlanner().then(({ settings: saved, days: history }) => {
      if (!active) return

      setSettings(saved)
      setDays(history)
      setReady(true)
    })

    return () => {
      active = false
    }
  }, [preferences])

  const updateSettings = useCallback(async (next: PlannerSettings) => {
    setSettings(next)
    await preferences.savePlannerSettings(next)
  }, [preferences])

  return { settings, days, ready, updateSettings }
}
