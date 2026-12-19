import { Check, X } from 'lucide-react'
import { messages } from '../i18n'

interface StudySessionHeaderProps {
  index: number
  total: number
  answeredCurrent: boolean
  quizLike: boolean
  correct: number
  wrong: number
  onExit: () => void
}

export function StudySessionHeader({
  index,
  total,
  answeredCurrent,
  quizLike,
  correct,
  wrong,
  onExit,
}: StudySessionHeaderProps) {
  const progressPercent = ((index + (answeredCurrent ? 1 : 0)) / total) * 100
  return (
    <>
      <header className="session-header">
        <button className="session-exit" onClick={onExit}>
          {messages.study.exit}
        </button>
        <div className="session-meta">
          <span className="session-count">{messages.study.progress(index + 1, total)}</span>
          {quizLike ? (
            <div
              className="session-score"
              role="status"
              aria-live="polite"
              aria-label={messages.study.scoreAria(correct, wrong)}
            >
              <span className="score-item score-correct" aria-hidden="true">
                <Check size={16} aria-hidden="true" />
                <strong>{correct}</strong>
              </span>
              <span className="score-item score-wrong" aria-hidden="true">
                <X size={16} aria-hidden="true" />
                <strong>{wrong}</strong>
              </span>
            </div>
          ) : null}
        </div>
      </header>

      <div className="progress-track" aria-hidden="true">
        <span style={{ width: `${progressPercent}%` }} />
      </div>
    </>
  )
}
