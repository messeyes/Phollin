import { useState } from 'react'
import type { ReviewRating } from '../domain/review'
import type { VocabularyItem } from '../domain/vocabulary'
import { messages } from '../i18n'
import {
  buildQuizQuestion,
  frenchText,
  type QuizQuestion,
  type SessionCard,
} from './session'
import type { FrenchVoice } from './useFrenchVoice'

export type StudyMode = 'review' | 'quiz' | 'free'

interface StudySessionProps {
  mode: StudyMode
  cards: SessionCard[]
  pool?: readonly VocabularyItem[]
  voice: FrenchVoice
  onAnswer: (itemId: string, rating: ReviewRating) => void
  onActivity?: () => void
  onFinish: (answered: number) => void
  onExit: () => void
}

function SpeakButton({ voice, text }: { voice: FrenchVoice; text: string }) {
  const unavailable = voice.checked && !voice.available

  return (
    <span className="speaker-control">
      <button
        type="button"
        className="speaker"
        onClick={() => voice.speak(text)}
        disabled={unavailable}
        aria-label={messages.study.speak}
      >
        {messages.study.speakShort}
      </button>
      {unavailable ? (
        <span className="voice-warning" role="status">
          {messages.study.voiceUnavailable}
        </span>
      ) : null}
    </span>
  )
}

export function StudySession({
  mode,
  cards,
  pool,
  voice,
  onAnswer,
  onActivity,
  onFinish,
  onExit,
}: StudySessionProps) {
  const [questions] = useState<QuizQuestion[]>(() =>
    mode === 'quiz'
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
  const total = mode === 'quiz' ? questions.length : cards.length
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [selected, setSelected] = useState<number | null>(null)
  const [answered, setAnswered] = useState(0)

  const question = mode === 'quiz' ? questions[index] : undefined
  const card = mode === 'quiz' ? question : cards[index]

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
  const french = frenchText(item)
  const isQuiz = mode === 'quiz'
  const isFree = mode === 'free'
  const translation = item.translations.join(', ')
  const prompt = direction === 'fr-pt' ? french : translation
  const answer = direction === 'fr-pt' ? translation : french

  const advance = (answeredCount: number) => {
    if (index + 1 >= total) {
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

    setSelected(optionIndex)
    onAnswer(item.id, optionIndex === question?.correctIndex ? 'good' : 'again')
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
          <button className="session-exit" onClick={onExit}>
            {messages.study.exit}
          </button>
          <span className="session-count">
            {messages.study.progress(index + 1, total)}
          </span>
        </header>

        <div className="progress-track" aria-hidden="true">
          <span style={{ width: `${progressPercent}%` }} />
        </div>

        <div className="session-body">
          <p className="direction">
            {direction === 'fr-pt'
              ? messages.study.directionFrPt
              : messages.study.directionPtFr}
          </p>

          <div className="study-card">
            <h2 className="prompt">{prompt}</h2>
            {direction === 'fr-pt' ? <SpeakButton voice={voice} text={french} /> : null}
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

                  return (
                    <button
                      key={option}
                      className={`option${state}`}
                      onClick={() => choose(optionIndex)}
                      disabled={selected !== null}
                    >
                      {option}
                    </button>
                  )
                })}
              </div>

              {selected !== null ? (
                <div className={`feedback ${correct ? 'correct' : 'wrong'}`} role="status">
                  <strong>{correct ? messages.study.correct : messages.study.wrong}</strong>
                  <div className="feedback-answer">
                    <span>{messages.study.answerWas(answer)}</span>
                    {direction === 'pt-fr' ? (
                      <SpeakButton voice={voice} text={french} />
                    ) : null}
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <>
              {revealed ? (
                <div className="word-row">
                  <p className="answer">{answer}</p>
                  {direction === 'pt-fr' ? (
                    <SpeakButton voice={voice} text={french} />
                  ) : null}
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
