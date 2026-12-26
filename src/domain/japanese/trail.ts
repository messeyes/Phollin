export const TRAIL_PHASES = ['hiragana', 'katakana', 'kanji', 'practice', 'review'] as const

export type TrailPhaseId = (typeof TRAIL_PHASES)[number]
export type TrailPhaseStatus = 'locked' | 'available' | 'in-progress' | 'completed'

export const TRAIL_PASS_PERCENT = 80

export const TRAIL_PHASE_LESSONS: Record<TrailPhaseId, number> = {
  hiragana: 20,
  katakana: 20,
  kanji: 223,
  practice: 4,
  review: 1,
}

export interface TrailPhaseProgress {
  completedLessons: string[]
  bestQuizScore: number
  skipped: boolean
}

export interface TrailState {
  version: 1
  phases: Record<TrailPhaseId, TrailPhaseProgress>
}

function emptyPhase(): TrailPhaseProgress {
  return { completedLessons: [], bestQuizScore: 0, skipped: false }
}

export function emptyTrailState(): TrailState {
  return {
    version: 1,
    phases: {
      hiragana: emptyPhase(),
      katakana: emptyPhase(),
      kanji: emptyPhase(),
      practice: emptyPhase(),
      review: emptyPhase(),
    },
  }
}

export function parseTrailState(value: unknown): TrailState {
  const state = emptyTrailState()
  if (!value || typeof value !== 'object') return state
  const phases = (value as { phases?: unknown }).phases
  if (!phases || typeof phases !== 'object') return state

  for (const phase of TRAIL_PHASES) {
    const raw = (phases as Record<string, unknown>)[phase]
    if (!raw || typeof raw !== 'object') continue
    const entry = raw as Partial<TrailPhaseProgress>
    if (Array.isArray(entry.completedLessons)) {
      state.phases[phase].completedLessons = [
        ...new Set(entry.completedLessons.filter((id): id is string => typeof id === 'string')),
      ]
    }
    if (typeof entry.bestQuizScore === 'number' && Number.isFinite(entry.bestQuizScore)) {
      state.phases[phase].bestQuizScore = Math.max(0, Math.min(100, Math.round(entry.bestQuizScore)))
    }
    if (typeof entry.skipped === 'boolean') state.phases[phase].skipped = entry.skipped
  }
  return state
}

export function completeTrailLesson(
  state: TrailState,
  phase: TrailPhaseId,
  lessonId: string,
): TrailState {
  if (state.phases[phase].completedLessons.includes(lessonId)) return state
  return {
    ...state,
    phases: {
      ...state.phases,
      [phase]: {
        ...state.phases[phase],
        completedLessons: [...state.phases[phase].completedLessons, lessonId],
      },
    },
  }
}

export function recordTrailQuizScore(
  state: TrailState,
  phase: TrailPhaseId,
  percent: number,
): TrailState {
  const score = Math.max(0, Math.min(100, Math.round(percent)))
  if (score <= state.phases[phase].bestQuizScore) return state
  return {
    ...state,
    phases: {
      ...state.phases,
      [phase]: { ...state.phases[phase], bestQuizScore: score },
    },
  }
}

export function skipTrailPhase(state: TrailState, phase: TrailPhaseId): TrailState {
  if (state.phases[phase].skipped) return state
  return {
    ...state,
    phases: {
      ...state.phases,
      [phase]: { ...state.phases[phase], skipped: true },
    },
  }
}

export function isTrailPhaseComplete(state: TrailState, phase: TrailPhaseId): boolean {
  const progress = state.phases[phase]
  if (progress.skipped) return true
  return (
    progress.completedLessons.length >= TRAIL_PHASE_LESSONS[phase] &&
    progress.bestQuizScore >= TRAIL_PASS_PERCENT
  )
}

export function trailPhaseStatus(state: TrailState, phase: TrailPhaseId): TrailPhaseStatus {
  if (isTrailPhaseComplete(state, phase)) return 'completed'
  const index = TRAIL_PHASES.indexOf(phase)
  if (index > 0 && !isTrailPhaseComplete(state, TRAIL_PHASES[index - 1])) return 'locked'
  const progress = state.phases[phase]
  if (progress.completedLessons.length > 0 || progress.bestQuizScore > 0) return 'in-progress'
  return 'available'
}

export function trailPhasePercent(state: TrailState, phase: TrailPhaseId): number {
  if (state.phases[phase].skipped) return 100
  const total = TRAIL_PHASE_LESSONS[phase]
  const done = Math.min(total, state.phases[phase].completedLessons.length)
  return total === 0 ? 0 : Math.round((done / total) * 100)
}
