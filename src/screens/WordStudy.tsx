import { useMemo } from 'react'
import { useProgress } from '../presentation/hooks/useProgress'
import { recordStudyActivity } from '../infrastructure/storage/planner-store'
import { logReview } from '../infrastructure/storage/review-events'
import { todayLocal } from '../domain/dates'
import type { VocabularyItem } from '../domain/vocabulary'
import { buildSelectionSession } from '../domain/study/session'
import { StudySession } from '../study/StudySession'
import { useLanguageVoice } from '../study/useFrenchVoice'
import { useLanguage } from '../presentation/language/LanguageContext'

interface WordStudyProps {
  words: readonly VocabularyItem[]
  onFinish: (count: number) => void
  onExit: () => void
}

export function WordStudy({ words, onFinish, onExit }: WordStudyProps) {
  const { record } = useProgress()
  const { language } = useLanguage()
  const voice = useLanguageVoice(language)
  const cards = useMemo(() => buildSelectionSession(words), [words])

  return (
    <StudySession
      mode="review"
      cards={cards}
      voice={voice}
      onAnswer={(itemId, rating) => {
        record(itemId, rating, todayLocal())
        void logReview(itemId, rating, new Date(), language)
      }}
      onActivity={() => void recordStudyActivity(todayLocal())}
      onFinish={onFinish}
      onExit={onExit}
    />
  )
}
