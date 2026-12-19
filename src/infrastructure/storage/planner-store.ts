import type { LocalDate } from '../../domain/dates'
import {
  DEFAULT_DAILY_GOAL,
  DEFAULT_STUDY_WEEKDAYS,
  type PlannerSettings,
  type StudyDay,
} from '../../domain/study-plan/planner'
import { db } from './db'

function validWeekdays(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((day) => Number.isInteger(day) && day >= 0 && day <= 6)
  )
}

export async function loadPlannerSettings(): Promise<PlannerSettings> {
  const [goal, weekdays] = await Promise.all([
    db.settings.get('dailyGoal'),
    db.settings.get('studyWeekdays'),
  ])

  return {
    dailyGoal:
      typeof goal?.value === 'number' && Number.isInteger(goal.value) && goal.value > 0
        ? goal.value
        : DEFAULT_DAILY_GOAL,
    studyWeekdays: validWeekdays(weekdays?.value)
      ? weekdays.value
      : [...DEFAULT_STUDY_WEEKDAYS],
  }
}

export async function savePlannerSettings(settings: PlannerSettings): Promise<void> {
  await db.settings.bulkPut([
    { key: 'dailyGoal', value: settings.dailyGoal },
    { key: 'studyWeekdays', value: settings.studyWeekdays },
  ])
}

export async function loadStudyDays(): Promise<StudyDay[]> {
  return db.studyDays.orderBy('date').toArray()
}

export async function recordStudyActivity(date: LocalDate, goal?: number): Promise<void> {
  const dailyGoal = goal ?? (await loadPlannerSettings()).dailyGoal

  await db.transaction('rw', db.studyDays, async () => {
    const existing = await db.studyDays.get(date)
    await db.studyDays.put({
      date,
      cards: (existing?.cards ?? 0) + 1,
      goal: existing?.goal ?? dailyGoal,
    })
  })
}
