import { computeQuizScore, type QuizAnswer } from '../../domain/study/quiz-score'
import type { QuizQuestion } from '../../domain/study/session'
import { messages } from '../i18n'
import { SpeakButton } from './SpeakButton'
import { TargetText } from './LanguageText'
import type { LanguageVoice } from './useLanguageVoice'
import { speechText } from '../../domain/study/session'

function correctOptionText(question: QuizQuestion): string {
  const answer = question.options[question.correctIndex] ?? ''
  if (question.direction === 'translation-target') {
    const meta = question.optionMeta[answer]
    if (meta?.reading && meta.reading !== answer) return `${answer} (${meta.reading})`
  }
  return answer
}

interface StudyResultProps {
  partial: boolean
  total: number
  answers: QuizAnswer[]
  questions: QuizQuestion[]
  voice: LanguageVoice
  onRestart?: () => void | Promise<void>
  onExit: () => void
}

export function StudyResult({
  partial,
  total,
  answers,
  questions,
  voice,
  onRestart,
  onExit,
}: StudyResultProps) {
  const score = computeQuizScore(answers)
  const wrongQuestions = answers
    .filter((entry) => !entry.correct)
    .map((entry) => questions[entry.questionIndex])
    .filter((entry): entry is QuizQuestion => entry !== undefined)
  const correctWidth = score.answered === 0 ? 0 : (score.correct / score.answered) * 100

  return (
    <section className="session">
      <div className="session-inner">
        <header className="session-header result-header">
          <h2 className="result-title">
            {partial ? messages.study.partialTitle : messages.study.resultTitle}
          </h2>
        </header>

        <div className="result-card">
          <p className="result-summary">
            {messages.study.resultSummary(score.correct, score.wrong, score.percent)}
          </p>
          <div
            className="result-bar"
            role="img"
            aria-label={messages.study.resultBarAria(score.correct, score.wrong)}
          >
            {score.answered > 0 ? (
              <>
                <span className="result-correct" style={{ width: `${correctWidth}%` }} />
                <span className="result-wrong" style={{ width: `${100 - correctWidth}%` }} />
              </>
            ) : null}
          </div>
          <div className="result-meta">
            <span>{messages.study.resultOf(score.correct, score.answered)}</span>
            {partial ? (
              <span>{messages.study.partialNote(score.answered, total)}</span>
            ) : null}
          </div>

          <div className="result-wrong">
            <h3>{messages.study.wrongTitle}</h3>
            {wrongQuestions.length === 0 ? (
              <p className="muted">{messages.study.noWrong}</p>
            ) : (
              <ul className="result-wrong-list">
                {wrongQuestions.map((wrongQuestion, wrongIndex) => (
                  <li
                    className="result-wrong-item"
                    key={`${wrongQuestion.item.id}-${wrongIndex}`}
                  >
                    <div className="result-wrong-copy">
                      <strong className="result-wrong-term">
                        <TargetText item={wrongQuestion.item} />
                      </strong>
                      <span className="result-wrong-answer">
                        {messages.study.correctAnswer(correctOptionText(wrongQuestion))}
                      </span>
                    </div>
                    <SpeakButton voice={voice} text={speechText(wrongQuestion.item)} />
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="result-actions">
            <button
              type="button"
              className="primary"
              disabled={!onRestart}
              onClick={() => void onRestart?.()}
            >
              {messages.study.practiceAgain}
            </button>
            <button type="button" className="secondary" onClick={onExit}>
              {messages.study.back}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
