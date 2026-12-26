import { useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useLanguage } from '../language/useLanguage'
import { useTrail } from '../hooks/useTrail'
import { useGamification } from '../hooks/useGamification'
import { useLanguageVoice } from '../study/useLanguageVoice'
import { useServices } from '../../app/useServices'
import { QuizOptions } from '../study/QuizOptions'
import { StudyResult } from '../study/StudyResult'
import { StudySessionHeader } from '../study/StudySessionHeader'
import { SpeakButton } from '../study/SpeakButton'
import { kanaQuestionToQuizQuestion } from '../kana/kanaQuiz'
import { FEATURE_FLAGS } from '../../domain/features'
import {
  buildKanaQuestion,
  getKanaItems,
  getKanaLesson,
  getLessonItems,
  type KanaQuestion,
  type KanaScript,
} from '../../domain/japanese/kana'
import { shuffle } from '../../domain/study/selection'
import { computeQuizScore, recordQuizAnswer, type QuizAnswer } from '../../domain/study/quiz-score'
import type { QuizQuestion } from '../../domain/study/session'
import { messages } from '../i18n'

function isKanaScript(value: string | undefined): value is KanaScript {
  return value === 'hiragana' || value === 'katakana'
}

interface KanaQuizEntry {
  question: KanaQuestion
  quiz: QuizQuestion
}

function buildEntries(script: KanaScript, lessonId: string): KanaQuizEntry[] {
  const lessonItems =
    lessonId === 'all' ? getKanaItems(script) : getLessonItems(script, lessonId)
  const questions: KanaQuestion[] =
    lessonId === 'all'
      ? shuffle(lessonItems)
          .slice(0, Math.min(20, lessonItems.length))
          .map((item) =>
            buildKanaQuestion(
              item,
              script,
              Math.random() < 0.5 ? 'kana-to-romaji' : 'romaji-to-kana',
            ),
          )
      : shuffle(
          lessonItems.flatMap((item) => [
            buildKanaQuestion(item, script, 'kana-to-romaji'),
            buildKanaQuestion(item, script, 'romaji-to-kana'),
          ]),
        )
  return questions.map((question) => ({
    question,
    quiz: kanaQuestionToQuizQuestion(question),
  }))
}

export function KanaQuizScreen() {
  const { language } = useLanguage()
  const { script: scriptParam, lessonId } = useParams()

  if (!FEATURE_FLAGS.japaneseTrail || language !== 'ja') {
    return <Navigate to="/overview" replace />
  }
  if (!isKanaScript(scriptParam) || !lessonId) {
    return <Navigate to="/trail" replace />
  }
  if (lessonId !== 'all' && !getKanaLesson(scriptParam, lessonId)) {
    return <Navigate to={`/trail/kana/${scriptParam}`} replace />
  }

  return <KanaQuiz key={`${scriptParam}-${lessonId}`} script={scriptParam} lessonId={lessonId} />
}

function KanaQuiz({ script, lessonId }: { script: KanaScript; lessonId: string }) {
  const navigate = useNavigate()
  const { study } = useServices()
  const { config, preferences } = useLanguage()
  const trail = useTrail()
  const gamification = useGamification()
  const voice = useLanguageVoice('ja')
  const [entries, setEntries] = useState(() => buildEntries(script, lessonId))
  const questions = entries.map((entry) => entry.quiz)
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [answers, setAnswers] = useState<QuizAnswer[]>([])
  const answersRef = useRef<QuizAnswer[]>([])
  const [finished, setFinished] = useState<{ partial: boolean } | null>(null)
  const finishedRef = useRef(false)

  const total = entries.length
  const entry = entries[index]
  const score = computeQuizScore(answers)
  const quiz = entry?.quiz
  const kana = entry?.question.item.kana ?? ''
  const romaji = entry?.question.item.romaji ?? ''
  const targetSide = quiz?.direction === 'target-translation'
  const answerIndex = quiz?.correctIndex ?? 0

  const close = () => navigate(`/trail/kana/${script}`)

  const finish = (partial: boolean) => {
    if (finishedRef.current) return
    finishedRef.current = true
    const finalAnswers = answersRef.current
    if (finalAnswers.length > 0) {
      trail.recordQuizScore(script, computeQuizScore(finalAnswers).percent)
    }
    void study
      .finishQuiz({
        language: config.id,
        level: 'ALL',
        mode: 'quiz',
        answers: finalAnswers,
        at: new Date(),
      })
      .catch(() => undefined)
    setFinished({ partial })
  }

  const restart = () => {
    finishedRef.current = false
    answersRef.current = []
    setAnswers([])
    setIndex(0)
    setSelected(null)
    setFinished(null)
    setEntries(buildEntries(script, lessonId))
  }

  if (finished) {
    return (
      <StudyResult
        partial={finished.partial}
        total={total}
        answers={answers}
        questions={questions}
        voice={voice}
        onRestart={restart}
        onExit={close}
      />
    )
  }

  if (!entry || !quiz) {
    return (
      <section className="session">
        <div className="session-inner">
          <p className="muted">{messages.study.allDone}</p>
          <button className="secondary" onClick={close}>
            {messages.study.back}
          </button>
        </div>
      </section>
    )
  }

  const handleExit = () => {
    if (answersRef.current.length > 0) {
      finish(true)
      return
    }
    close()
  }

  const choose = (optionIndex: number) => {
    if (selected !== null) return
    const correct = optionIndex === answerIndex
    setSelected(optionIndex)
    const nextAnswers = recordQuizAnswer(answersRef.current, {
      questionIndex: index,
      itemId: `${script}:${kana}`,
      correct,
    })
    answersRef.current = nextAnswers
    setAnswers(nextAnswers)
    if (correct && gamification.visible) void gamification.award('correct')
  }

  const advance = () => {
    if (index + 1 >= total) {
      finish(false)
      return
    }
    setIndex((current) => current + 1)
    setSelected(null)
  }

  const label =
    lessonId === 'all'
      ? messages.kana.quiz.allLabel
      : messages.kana.lessons[lessonId as keyof typeof messages.kana.lessons] ?? lessonId
  const directionText =
    entry.question.direction === 'kana-to-romaji'
      ? messages.kana.quiz.kanaToRomaji
      : messages.kana.quiz.romajiToKana
  const answerDisplay = quiz.options[answerIndex] ?? ''

  return (
    <section className="session">
      <div className="session-inner">
        <StudySessionHeader
          index={index}
          total={total}
          answeredCurrent={selected !== null}
          quizLike
          correct={score.correct}
          wrong={score.wrong}
          onExit={handleExit}
        />

        <div className="session-body">
          <p className="direction">
            {messages.kana.quizTitle(label)} · {directionText}
          </p>

          <div className="study-card">
            <h2 className={`prompt kana-quiz-prompt${targetSide ? ' is-kana' : ' is-romaji'}`}>
              <span lang={targetSide ? 'ja' : 'en'}>{targetSide ? kana : romaji}</span>
            </h2>
            <SpeakButton voice={voice} text={kana} showWarning />
          </div>

          <QuizOptions
            question={quiz}
            targetSide={targetSide ?? false}
            translationLanguage={preferences.translationLanguage}
            selected={selected}
            showFurigana={preferences.showFurigana}
            showRomaji={preferences.showRomaji}
            voice={voice}
            onChoose={choose}
          />

          {selected !== null ? (
            <div
              className={`feedback ${selected === answerIndex ? 'correct' : 'wrong'}`}
              role="status"
            >
              <strong>
                {selected === answerIndex ? messages.study.correct : messages.study.wrong}
              </strong>
              <div className="feedback-answer">
                <span>{messages.study.answerWas(answerDisplay)}</span>
                <SpeakButton voice={voice} text={kana} showWarning />
              </div>
            </div>
          ) : null}
        </div>

        {selected !== null ? (
          <footer className="session-footer">
            <button className="primary session-continue" onClick={advance}>
              {messages.study.continue}
            </button>
          </footer>
        ) : null}
      </div>
    </section>
  )
}
