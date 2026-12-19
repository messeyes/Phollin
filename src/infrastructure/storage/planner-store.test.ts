import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, test } from 'vitest'
import { db } from './db'
import {
  loadPlannerSettings,
  loadStudyDays,
  recordStudyActivity,
  savePlannerSettings,
} from './planner-store'

beforeEach(async () => {
  await db.settings.clear()
  await db.studyDays.clear()
})

afterAll(async () => {
  await db.delete()
})

describe('planner settings', () => {
  test('começa com meta 20 e todos os dias', async () => {
    expect(await loadPlannerSettings()).toEqual({
      dailyGoal: 20,
      studyWeekdays: [0, 1, 2, 3, 4, 5, 6],
    })
  })

  test('salva e lê meta e dias escolhidos', async () => {
    await savePlannerSettings({ dailyGoal: 35, studyWeekdays: [1, 3, 5] })

    expect(await loadPlannerSettings()).toEqual({
      dailyGoal: 35,
      studyWeekdays: [1, 3, 5],
    })
  })

  test('substitui a configuração anterior', async () => {
    await savePlannerSettings({ dailyGoal: 35, studyWeekdays: [1, 3, 5] })
    await savePlannerSettings({ dailyGoal: 10, studyWeekdays: [0, 6] })

    expect(await loadPlannerSettings()).toEqual({
      dailyGoal: 10,
      studyWeekdays: [0, 6],
    })
  })
})

describe('study days', () => {
  test('registra e incrementa cartões do dia', async () => {
    await recordStudyActivity('2026-12-14', 20)
    await recordStudyActivity('2026-12-14', 30)

    expect(await loadStudyDays()).toEqual([{ date: '2026-12-14', cards: 2, goal: 20 }])
  })

  test('usa a meta salva quando o objetivo não é informado', async () => {
    await savePlannerSettings({ dailyGoal: 15, studyWeekdays: [1, 2, 3] })
    await recordStudyActivity('2026-12-14')

    expect(await loadStudyDays()).toEqual([{ date: '2026-12-14', cards: 1, goal: 15 }])
  })

  test('lê os dias em ordem', async () => {
    await recordStudyActivity('2026-12-15', 20)
    await recordStudyActivity('2026-12-13', 20)

    expect((await loadStudyDays()).map((day) => day.date)).toEqual([
      '2026-12-13',
      '2026-12-15',
    ])
  })
})
