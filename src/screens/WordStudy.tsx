import { useMemo } from 'react'
import { useProgress } from '../data/useProgress'
import { recordStudyActivity } from '../data/planner-store'
import { logReview } from '../data/review-events'
import { todayLocal } from '../domain/dates'
import type { VocabularyItem } from '../domain/vocabulary'
import { buildSelectionSession } from '../study/session'
import { StudySession } from '../study/StudySession'
import { useFrenchVoice } from '../study/useFrenchVoice'

interface WordStudyProps {
  words: readonly VocabularyItem[]
  onFinish: (count: number) => void
  onExit: () => void
}

export function WordStudy({ words, onFinish, onExit }: WordStudyProps) {
  const { record } = useProgress()
  const voice = useFrenchVoice()
  const cards = useMemo(() => buildSelectionSession(words), [words])

  return (
    <StudySession
      mode="review"
      cards={cards}
      voice={voice}
      onAnswer={(itemId, rating) => {
        record(itemId, rating, todayLocal())
        void logReview(itemId, rating)
      }}
      onActivity={() => void recordStudyActivity(todayLocal())}
      onFinish={onFinish}
      onExit={onExit}
    />
  )
}
