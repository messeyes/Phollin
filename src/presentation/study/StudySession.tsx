import { useRef, useState } from 'react'
import { Check, Volume2, X } from 'lucide-react'
import { saveQuizSession } from '../../infrastructure/storage/quiz-sessions'
import type { QuizSessionLevel, QuizSessionMode } from '../../domain/quiz'
import type { ReviewRating } from '../../domain/review'
import type { TranslationLanguage, VocabularyItem } from '../../domain/vocabulary'
import { messages } from '../i18n'
import { useLanguage } from '../language/LanguageContext'
import { SpeakButton } from './SpeakButton'
import { TargetText } from './LanguageText'
import { computeQuizScore, recordQuizAnswer, type QuizAnswer } from '../../domain/study/quiz-score'
import {
  buildQuizQuestion,
  speechText,
  targetText,
  translationText,
  type CardDirection,
  type QuizQuestion,
  type SessionCard,
} from '../../domain/study/session'
import type { LanguageVoice } from './useFrenchVoice'

export type StudyMode = 'review' | 'quiz' | 'free'

interface StudySessionProps {
  mode: StudyMode
  cards: SessionCard[]
  pool?: readonly VocabularyItem[]
  voice: LanguageVoice
  level?: QuizSessionLevel
  onAnswer: (itemId: string, rating: ReviewRating) => void
  onActivity?: () => void
  onFinish: (answered: number) => void
  onExit: () => void
  onRestart?: () => void | Promise<void>
}

function optionText(item: VocabularyItem, direction: CardDirection): string {
  return direction === 'target-translation' ? item.translations[0] ?? '' : targetText(item)
}

function correctOptionText(question: QuizQuestion): string {
  const answer = question.options[question.correctIndex] ?? ''
  if (question.direction === 'translation-target') {
    const meta = question.optionMeta[answer]
    if (meta?.reading && meta.reading !== answer) return `${answer} (${meta.reading})`
  }
  return answer
}

export function StudySession({
  mode,
  cards,
  pool,
  voice,
  level = 'ALL',
  onAnswer,
  onActivity,
  onFinish,
  onExit,
  onRestart,
}: StudySessionProps) {
  const { config, preferences } = useLanguage()
  const [questions] = useState<QuizQuestion[]>(() =>
    mode === 'quiz' || mode === 'free'
      ? cards.flatMap((card) => {
          const question = buildQuizQuestion(
            card.item,
            pool ?? cards.map((entry) => entry.item),
            card.direction,
          )
          return question ? [question] : []
        })
      : [],
  )
  const total = mode === 'quiz' || mode === 'free' ? questions.length : cards.length
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [selected, setSelected] = useState<number | null>(null)
  const [answered, setAnswered] = useState(0)
  const [answers, setAnswers] = useState<QuizAnswer[]>([])
  const answersRef = useRef<QuizAnswer[]>([])
  const [result, setResult] = useState<{ partial: boolean } | null>(null)
  const finishedRef = useRef(false)

  const quizLike = mode === 'quiz' || mode === 'free'
  const question = quizLike ? questions[index] : undefined
  const card = quizLike ? question : cards[index]
  const score = computeQuizScore(answers)

  const finishSession = (partial: boolean) => {
    if (finishedRef.current) return
    finishedRef.current = true
    const finalAnswers = answersRef.current
    if (quizLike) {
      const finalScore = computeQuizScore(finalAnswers)
      void saveQuizSession({
        at: new Date().toISOString(),
        language: config.id,
        level: level ?? 'ALL',
        mode: mode as QuizSessionMode,
        correct: finalScore.correct,
        wrong: finalScore.wrong,
      }).catch(() => undefined)
    }
    setResult({ partial })
  }

  if (result) {
    const wrongQuestions = answers
      .filter((entry) => !entry.correct)
      .map((entry) => questions[entry.questionIndex])
      .filter((entry): entry is QuizQuestion => entry !== undefined)

    const correctWidth =
      score.answered === 0 ? 0 : (score.correct / score.answered) * 100

    return (
      <section className="session">
        <div className="session-inner">
          <header className="session-header result-header">
            <h2 className="result-title">
              {result.partial ? messages.study.partialTitle : messages.study.resultTitle}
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
                  <span
                    className="result-correct"
                    style={{ width: `${correctWidth}%` }}
                  />
                  <span
                    className="result-wrong"
                    style={{ width: `${100 - correctWidth}%` }}
                  />
                </>
              ) : null}
            </div>
            <div className="result-meta">
              <span>{messages.study.resultOf(score.correct, score.answered)}</span>
              {result.partial ? (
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
                      <SpeakButton
                        voice={voice}
                        text={speechText(wrongQuestion.item)}
                      />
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

  if (!card) {
    return (
      <section className="session">
        <div className="session-inner">
          <p className="muted">{messages.study.allDone}</p>
          <button className="secondary" onClick={onExit}>
            {messages.study.back}
          </button>
        </div>
      </section>
    )
  }

  const item = card.item
  const direction = card.direction
  const isQuiz = quizLike
  const isFree = mode === 'free'
  const translationLanguage: TranslationLanguage =
    item.translationLanguage ?? preferences.translationLanguage
  const translation = translationText(item)
  const spoken = speechText(item)
  const answer = optionText(item, direction)
  const targetSide = direction === 'target-translation'
  const answerDisplay =
    !targetSide && item.language === 'ja' && item.reading && item.reading !== item.lemma
      ? `${answer} (${item.reading})`
      : answer
  const directionLabel = targetSide
    ? messages.study.direction(
        config.namePt,
        messages.study.translationLanguages[translationLanguage],
      )
    : messages.study.direction(
        messages.study.translationLanguages[translationLanguage],
        config.namePt,
      )

  const handleExit = () => {
    if (quizLike) {
      finishSession(true)
      return
    }
    onExit()
  }

  const advance = (answeredCount: number) => {
    if (index + 1 >= total) {
      if (quizLike) {
        finishSession(false)
        return
      }
      onFinish(answeredCount)
      return
    }

    setIndex(index + 1)
    setRevealed(false)
    setSelected(null)
  }

  const rate = (rating: ReviewRating) => {
    onAnswer(item.id, rating)
    onActivity?.()
    const count = answered + 1
    setAnswered(count)
    advance(count)
  }

  const nextFree = () => {
    onActivity?.()
    const count = answered + 1
    setAnswered(count)
    advance(count)
  }

  const choose = (optionIndex: number) => {
    if (selected !== null) return

    const isCorrect = optionIndex === question?.correctIndex
    setSelected(optionIndex)
    const nextAnswers = recordQuizAnswer(answersRef.current, {
      questionIndex: index,
      itemId: item.id,
      correct: isCorrect,
    })
    answersRef.current = nextAnswers
    setAnswers(nextAnswers)
    if (!isFree) {
      onAnswer(item.id, isCorrect ? 'good' : 'again')
    }
    onActivity?.()
    setAnswered(answered + 1)
  }

  const correct = question !== undefined && selected === question.correctIndex
  const answeredCurrent = isQuiz ? selected !== null : revealed
  const progressPercent = ((index + (answeredCurrent ? 1 : 0)) / total) * 100

  return (
    <section className="session">
      <div className="session-inner">
        <header className="session-header">
          <button className="session-exit" onClick={handleExit}>
            {messages.study.exit}
          </button>
          <div className="session-meta">
            <span className="session-count">
              {messages.study.progress(index + 1, total)}
            </span>
            {quizLike ? (
              <div
                className="session-score"
                role="status"
                aria-live="polite"
                aria-label={messages.study.scoreAria(score.correct, score.wrong)}
              >
                <span className="score-item score-correct" aria-hidden="true">
                  <Check size={16} aria-hidden="true" />
                  <strong>{score.correct}</strong>
                </span>
                <span className="score-item score-wrong" aria-hidden="true">
                  <X size={16} aria-hidden="true" />
                  <strong>{score.wrong}</strong>
                </span>
              </div>
            ) : null}
          </div>
        </header>

        <div className="progress-track" aria-hidden="true">
          <span style={{ width: `${progressPercent}%` }} />
        </div>

        <div className="session-body">
          <p className="direction">{directionLabel}</p>

          <div className="study-card">
            <h2 className="prompt">
              {targetSide ? <TargetText item={item} /> : translation}
            </h2>
            {targetSide ? <SpeakButton voice={voice} text={spoken} showWarning /> : null}
          </div>

          {isQuiz && question ? (
            <>
              <div className="options">
                {question.options.map((option, optionIndex) => {
                  const state =
                    selected === null
                      ? ''
                      : optionIndex === question.correctIndex
                        ? ' correct'
                        : optionIndex === selected
                          ? ' wrong'
                          : ''
                  const meta = question.optionMeta[option]
                  const showReading =
                    !targetSide && meta?.reading && meta.reading !== option
                  const showRomaji =
                    !targetSide && preferences.showRomaji && meta?.romanization

                  return (
                    <div className="option-row" key={option}>
                      <button
                        className={`option${state}`}
                        onClick={() => choose(optionIndex)}
                        disabled={selected !== null}
                        lang={targetSide ? translationLanguage : item.language}
                      >
                        <span>{option}</span>
                        {showReading && preferences.showFurigana ? (
                          <span className="option-reading">{meta.reading}</span>
                        ) : null}
                        {showRomaji ? (
                          <span className="option-romanization">{meta.romanization}</span>
                        ) : null}
                      </button>
                      {!targetSide ? (
                        <button
                          type="button"
                          className="option-speak"
                          disabled={!voice.available}
                          aria-label={`${messages.study.speakShort}: ${option}`}
                          onClick={() => voice.speak(meta?.reading ?? option)}
                        >
                          <Volume2 size={18} aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  )
                })}
              </div>

              {selected !== null ? (
                <div className={`feedback ${correct ? 'correct' : 'wrong'}`} role="status">
                  <strong>{correct ? messages.study.correct : messages.study.wrong}</strong>
                  <div className="feedback-answer">
                    <span>{messages.study.answerWas(answerDisplay)}</span>
                    <SpeakButton voice={voice} text={spoken} showWarning />
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <>
              {revealed ? (
                <div className="word-row">
                  {targetSide ? (
                    <p className="answer" lang={translationLanguage}>
                      {translation}
                    </p>
                  ) : (
                    <p className="answer">
                      <TargetText item={item} />
                    </p>
                  )}
                  <SpeakButton voice={voice} text={spoken} showWarning />
                </div>
              ) : (
                <button className="primary session-action" onClick={() => setRevealed(true)}>
                  {messages.study.showAnswer}
                </button>
              )}

              {revealed && isFree ? (
                <button className="primary session-action" onClick={nextFree}>
                  {messages.study.next}
                </button>
              ) : null}

              {revealed && !isFree ? (
                <div className="ratings">
                  <button className="rating rating-again" onClick={() => rate('again')}>
                    {messages.study.again}
                  </button>
                  <button className="rating rating-hard" onClick={() => rate('hard')}>
                    {messages.study.hard}
                  </button>
                  <button className="rating rating-good" onClick={() => rate('good')}>
                    {messages.study.good}
                  </button>
                  <button className="rating rating-easy" onClick={() => rate('easy')}>
                    {messages.study.easy}
                  </button>
                </div>
              ) : null}
            </>
          )}
        </div>

        {isQuiz && selected !== null ? (
          <footer className="session-footer">
            <button className="primary session-continue" onClick={() => advance(answered)}>
              {messages.study.continue}
            </button>
          </footer>
        ) : null}
      </div>
    </section>
  )
}
