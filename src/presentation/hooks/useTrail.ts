import { useCallback, useEffect, useState } from 'react'
import { useServices } from '../../app/useServices'
import {
  completeTrailLesson,
  emptyTrailState,
  recordTrailQuizScore,
  skipTrailPhase,
  type TrailPhaseId,
  type TrailState,
} from '../../domain/japanese/trail'

export function useTrail() {
  const { trail } = useServices()
  const [state, setState] = useState<TrailState>(emptyTrailState)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let active = true
    trail
      .loadTrail()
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
  }, [trail])

  const completeLesson = useCallback(
    (phase: TrailPhaseId, lessonId: string) => {
      setState((current) => {
        const next = completeTrailLesson(current, phase, lessonId)
        if (next !== current) void trail.saveTrail(next).catch(() => undefined)
        return next
      })
    },
    [trail],
  )

  const recordQuizScore = useCallback(
    (phase: TrailPhaseId, percent: number) => {
      setState((current) => {
        const next = recordTrailQuizScore(current, phase, percent)
        if (next !== current) void trail.saveTrail(next).catch(() => undefined)
        return next
      })
    },
    [trail],
  )

  const skipPhase = useCallback(
    (phase: TrailPhaseId) => {
      setState((current) => {
        const next = skipTrailPhase(current, phase)
        if (next !== current) void trail.saveTrail(next).catch(() => undefined)
        return next
      })
    },
    [trail],
  )

  return { state, ready, completeLesson, recordQuizScore, skipPhase }
}
