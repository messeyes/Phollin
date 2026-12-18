import { useState } from 'react'
import { Volume2 } from 'lucide-react'
import type { ReviewRating } from '../domain/review'
import type { TranslationLanguage, VocabularyItem } from '../domain/vocabulary'
import { messages } from '../i18n'
import { useLanguage } from '../languages/LanguageContext'
import { SpeakButton } from './SpeakButton'
import { TargetText } from './LanguageText'
import {
  buildQuizQuestion,
  speechText,
  targetText,
  translationText,
  type CardDirection,
  type QuizQuestion,
  type SessionCard,
} from './session'
import type { LanguageVoice } from './useFrenchVoice'

export type StudyMode = 'review' | 'quiz' | 'free'

interface StudySessionProps {
  mode: StudyMode
  cards: SessionCard[]
  pool?: readonly VocabularyItem[]
  voice: LanguageVoice
  onAnswer: (itemId: string, rating: ReviewRating) => void
  onActivity?: () => void
  onFinish: (answered: number) => void
  onExit: () => void
}

function optionText(item: VocabularyItem, direction: CardDirection): string {
  return direction === 'target-translation' ? item.translations[0] ?? '' : targetText(item)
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

  const quizLike = mode === 'quiz' || mode === 'free'
  const question = quizLike ? questions[index] : undefined
  const card = quizLike ? question : cards[index]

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
    if (!isFree) {
      onAnswer(item.id, optionIndex === question?.correctIndex ? 'good' : 'again')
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
