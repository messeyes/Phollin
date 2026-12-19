import { useCallback, useEffect, useState } from 'react'
import {
  DEFAULT_DAILY_GOAL,
  DEFAULT_STUDY_WEEKDAYS,
  type PlannerSettings,
  type StudyDay,
} from '../../domain/study-plan/planner'
import {
  loadPlannerSettings,
  loadStudyDays,
  savePlannerSettings,
} from '../../infrastructure/storage/planner-store'

export function usePlanner() {
  const [settings, setSettings] = useState<PlannerSettings>({
    dailyGoal: DEFAULT_DAILY_GOAL,
    studyWeekdays: [...DEFAULT_STUDY_WEEKDAYS],
  })
  const [days, setDays] = useState<StudyDay[]>([])
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let active = true

    Promise.all([loadPlannerSettings(), loadStudyDays()]).then(([saved, history]) => {
      if (!active) return

      setSettings(saved)
      setDays(history)
      setReady(true)
    })

    return () => {
      active = false
    }
  }, [])

  const updateSettings = useCallback(async (next: PlannerSettings) => {
    setSettings(next)
    await savePlannerSettings(next)
  }, [])

  return { settings, days, ready, updateSettings }
}
