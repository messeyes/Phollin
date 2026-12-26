import { useCallback, useEffect, useState } from 'react'
import { useServices } from '../../app/useServices'
import {
  emptyWritingProgress,
  recordWritingAttempt,
  recordWritingCharacter,
  recordWritingStroke,
  writtenCorrectly,
  type WritingProgressState,
} from '../../domain/japanese/writing-progress'

export function useWritingProgress() {
  const { writing, ports } = useServices()
  const [state, setState] = useState<WritingProgressState>(emptyWritingProgress)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let active = true
    writing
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
  }, [writing])

  const update = useCallback(
    (reducer: (current: WritingProgressState, date: string) => WritingProgressState) => {
      setState((current) => {
        const next = reducer(current, ports.clock.today())
        if (next !== current) void writing.saveProgress(next).catch(() => undefined)
        return next
      })
    },
    [ports, writing],
  )

  const recordAttempt = useCallback(
    (character: string) => update((current, date) => recordWritingAttempt(current, character, date)),
    [update],
  )
  const recordStroke = useCallback(
    (character: string) => update((current, date) => recordWritingStroke(current, character, date)),
    [update],
  )
  const recordCharacter = useCallback(
    (character: string) =>
      update((current, date) => recordWritingCharacter(current, character, date)),
    [update],
  )
  const correctCount = useCallback(
    (character: string) => writtenCorrectly(state, character),
    [state],
  )

  return { state, ready, recordAttempt, recordStroke, recordCharacter, correctCount }
}
