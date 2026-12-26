import { useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useLanguage } from '../language/useLanguage'
import { useGamification } from '../hooks/useGamification'
import { useKanjiProgress } from '../hooks/useKanjiProgress'
import { useLanguageVoice } from '../study/useLanguageVoice'
import { useServices } from '../../app/useServices'
import { QuizOptions } from '../study/QuizOptions'
import { StudyResult } from '../study/StudyResult'
import { StudySessionHeader } from '../study/StudySessionHeader'
import { SpeakButton } from '../study/SpeakButton'
import { FEATURE_FLAGS } from '../../domain/features'
import {
  getAllKanji,
  getKanjiLevel,
  kanjiMeanings,
  kanjiReading,
  type KanjiEntry,
} from '../../domain/japanese/kanji'
import {
  kanjiProgressStatus,
  type KanjiProgressState,
} from '../../domain/japanese/kanji-progress'
import { buildQuizQuestion, type QuizQuestion } from '../../domain/study/session'
import { shuffle } from '../../domain/study/selection'
import {
  computeQuizScore,
  recordQuizAnswer,
  type QuizAnswer,
} from '../../domain/study/quiz-score'
import { kanjiToVocabulary } from '../kanji/kanjiVocabulary'
import type { TranslationLanguage } from '../../domain/vocabulary'
import { messages } from '../i18n'

const REVIEW_LIMIT = 20

interface ReviewEntry {
  entry: KanjiEntry
  question: QuizQuestion
}

function buildReviewEntries(
  language: TranslationLanguage,
  state: KanjiProgressState,
): ReviewEntry[] {
  const all = getAllKanji()
  const eligible = all.filter(
    (entry) =>
      kanjiProgressStatus(state, entry.kanji) !== 'new' &&
      kanjiMeanings(entry, language).length > 0,
  )
  const pool = all
    .filter((entry) => kanjiMeanings(entry, language).length > 0)
    .map((entry) =>
      kanjiToVocabulary(entry, language, getKanjiLevel(entry.kanji) ?? 'UNLEVELED'),
    )
  return shuffle(eligible)
    .slice(0, REVIEW_LIMIT)
    .flatMap((entry) => {
      const item = kanjiToVocabulary(
        entry,
        language,
        getKanjiLevel(entry.kanji) ?? 'UNLEVELED',
      )
      const question = buildQuizQuestion(item, pool, 'target-translation')
      return question ? [{ entry, question }] : []
    })
}

export function KanjiReviewScreen() {
  const { language } = useLanguage()

  if (!FEATURE_FLAGS.japaneseTrail || language !== 'ja') {
    return <Navigate to="/overview" replace />
  }

  return <KanjiReviewGate />
}

function KanjiReviewGate() {
  const { preferences } = useLanguage()
  const progress = useKanjiProgress()
  const translationLanguage = preferences.translationLanguage
  const all = getAllKanji()
  const collected = all.filter(
    (entry) => kanjiProgressStatus(progress.state, entry.kanji) !== 'new',
  )

  if (!progress.ready) {
    return (
      <section className="page kanji-page">
        <p className="panel empty-note">{messages.kanji.loading}</p>
      </section>
    )
  }

  if (collected.length === 0 || progress.state.items === undefined) {
    return <ReviewEmpty message={messages.kanji.reviewEmpty} />
  }
  if (
    translationLanguage === 'pt' &&
    collected.every((entry) => kanjiMeanings(entry, 'pt').length === 0)
  ) {
    return <ReviewEmpty message={messages.kanji.reviewNoPortuguese} />
  }

  return (
    <KanjiReviewQuiz
      key={translationLanguage}
      progress={progress}
      translationLanguage={translationLanguage}
    />
  )
}

function ReviewEmpty({ message }: { message: string }) {
  return (
    <section className="page kanji-page">
      <Link className="back-link" to="/trail/kanji">
        <ArrowLeft size={18} aria-hidden="true" />
        {messages.kanji.backToKanji}
      </Link>
      <header className="page-header">
        <h1>{messages.kanji.reviewTitle}</h1>
        <p>{messages.kanji.reviewDescription}</p>
      </header>
      <p className="panel empty-note">{message}</p>
    </section>
  )
}

function KanjiReviewQuiz({
  progress,
  translationLanguage,
}: {
  progress: ReturnType<typeof useKanjiProgress>
  translationLanguage: TranslationLanguage
}) {
  const navigate = useNavigate()
  const { study } = useServices()
  const { config, preferences } = useLanguage()
  const gamification = useGamification()
  const voice = useLanguageVoice('ja')
  const [entries, setEntries] = useState<ReviewEntry[]>(() =>
    buildReviewEntries(translationLanguage, progress.state),
  )
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [answers, setAnswers] = useState<QuizAnswer[]>([])
  const answersRef = useRef<QuizAnswer[]>([])
  const [finished, setFinished] = useState<{ partial: boolean } | null>(null)
  const finishedRef = useRef(false)
  const questions = entries.map((entry) => entry.question)
  const current = entries[index]
  const score = computeQuizScore(answers)

  const close = () => navigate('/trail/kanji')

  const finish = (partial: boolean) => {
    if (finishedRef.current) return
    finishedRef.current = true
    const finalAnswers = answersRef.current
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
    setEntries(buildReviewEntries(translationLanguage, progress.state))
    setAnswers([])
    setIndex(0)
    setSelected(null)
    setFinished(null)
  }

  if (finished) {
    return (
      <StudyResult
        partial={finished.partial}
        total={entries.length}
        answers={answers}
        questions={questions}
        voice={voice}
        onRestart={restart}
        onExit={close}
      />
    )
  }

  if (!current) {
    return <ReviewEmpty message={messages.kanji.reviewInsufficient} />
  }

  const quiz = current.question
  const kana = kanjiReading(current.entry)
  const answerIndex = quiz.correctIndex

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
      itemId: quiz.item.id,
      correct,
    })
    answersRef.current = nextAnswers
    setAnswers(nextAnswers)
    if (correct) {
      progress.mark(current.entry.kanji, 'mastered')
      if (gamification.visible) void gamification.award('correct')
    }
  }

  const advance = () => {
    if (index + 1 >= entries.length) {
      finish(false)
      return
    }
    setIndex((value) => value + 1)
    setSelected(null)
  }

  return (
    <section className="session">
      <div className="session-inner">
        <StudySessionHeader
          index={index}
          total={entries.length}
          answeredCurrent={selected !== null}
          quizLike
          correct={score.correct}
          wrong={score.wrong}
          onExit={handleExit}
        />

        <div className="session-body">
          <p className="direction">{messages.kanji.reviewDescription}</p>

          <div className="study-card">
            <h2 className="prompt kanji-review-prompt">
              <span lang="ja">{current.entry.kanji}</span>
            </h2>
            <SpeakButton voice={voice} text={kana} showWarning />
          </div>

          <QuizOptions
            question={quiz}
            targetSide
            translationLanguage={translationLanguage}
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
                <span>{messages.study.answerWas(quiz.options[answerIndex] ?? '')}</span>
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
