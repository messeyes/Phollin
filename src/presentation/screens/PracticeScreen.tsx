import { useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useLanguage } from '../language/useLanguage'
import { useServices } from '../../app/useServices'
import { useTrail } from '../hooks/useTrail'
import { useGamification } from '../hooks/useGamification'
import { useLanguageVoice } from '../study/useLanguageVoice'
import { QuizOptions } from '../study/QuizOptions'
import { StudyResult } from '../study/StudyResult'
import { StudySessionHeader } from '../study/StudySessionHeader'
import { SpeakButton } from '../study/SpeakButton'
import { FEATURE_FLAGS } from '../../domain/features'
import {
  MIN_PRACTICE_SENTENCES,
  PRACTICE_LEVELS,
  buildClozeQuestion,
  clozePrompt,
  getPracticeSentences,
  practiceLevelSummary,
  type ClozeQuestion,
  type PracticeLevel,
  type PracticeSentence,
} from '../../domain/japanese/practice'
import { shuffle } from '../../domain/study/selection'
import { computeQuizScore, recordQuizAnswer, type QuizAnswer } from '../../domain/study/quiz-score'
import type { QuizQuestion } from '../../domain/study/session'
import type { TranslationLanguage, VocabularyItem } from '../../domain/vocabulary'
import { messages } from '../i18n'

const SESSION_SIZE = 10

interface PracticeEntry {
  cloze: ClozeQuestion
  quiz: QuizQuestion
}

function sentenceToVocabulary(
  sentence: PracticeSentence,
  translation: string,
  translationLanguage: TranslationLanguage,
): VocabularyItem {
  return {
    id: `practice:${sentence.id}`,
    language: 'ja',
    lemma: sentence.blank,
    partOfSpeech: sentence.pos,
    translations: [translation],
    register: 'neutral',
    level: sentence.level,
    theme: 'practice',
    source: 'tatoeba',
    translationLanguage,
  }
}

function buildEntries(
  level: PracticeLevel,
  translationLanguage: TranslationLanguage,
  vocabulary: readonly VocabularyItem[],
): PracticeEntry[] {
  const entries: PracticeEntry[] = []
  const sentences = shuffle(getPracticeSentences(level, translationLanguage))
  for (const sentence of sentences) {
    if (entries.length >= SESSION_SIZE) break
    const cloze = buildClozeQuestion(sentence, vocabulary, translationLanguage)
    if (!cloze) continue
    const item = sentenceToVocabulary(sentence, cloze.translation, translationLanguage)
    entries.push({
      cloze,
      quiz: {
        item,
        direction: 'translation-target',
        options: cloze.options,
        optionMeta: {},
        correctIndex: cloze.correctIndex,
      },
    })
  }
  return entries
}

export function PracticeScreen() {
  const { language } = useLanguage()

  if (!FEATURE_FLAGS.japaneseTrail || language !== 'ja') {
    return <Navigate to="/overview" replace />
  }

  return <PracticeOverview />
}

function PracticeOverview() {
  const { preferences } = useLanguage()
  const translationLanguage = preferences.translationLanguage
  const summary = practiceLevelSummary(translationLanguage)
  const available = summary.filter((item) => item.available)
  const [selected, setSelected] = useState<PracticeLevel>(() => available[0]?.level ?? 'N5')
  const [active, setActive] = useState<PracticeLevel | null>(null)
  const selectedAvailable = summary.some((item) => item.level === selected && item.available)
  const unavailable = summary.filter((item) => !item.available)

  if (active) {
    return (
      <PracticeQuiz
        key={`${active}-${translationLanguage}`}
        level={active}
        translationLanguage={translationLanguage}
        onExit={() => setActive(null)}
      />
    )
  }

  return (
    <section className="page practice-page">
      <Link className="back-link" to="/trail">
        <ArrowLeft size={18} aria-hidden="true" />
        {messages.practice.backToTrail}
      </Link>

      <header className="page-header">
        <h1>{messages.practice.title}</h1>
        <p>{messages.practice.description}</p>
      </header>

      <section className="panel practice-levels-panel">
        <h2>{messages.practice.levelLabel}</h2>
        <div className="practice-levels" role="group" aria-label={messages.practice.levelLabel}>
          {summary.map((item) => (
            <button
              key={item.level}
              type="button"
              className={`button practice-level${selected === item.level ? ' is-active' : ''}`}
              aria-label={
                item.available
                  ? messages.practice.levelSummary(item.level, item.count)
                  : messages.practice.levelUnavailable(item.level, item.count, MIN_PRACTICE_SENTENCES)
              }
              aria-pressed={selected === item.level}
              disabled={!item.available}
              onClick={() => setSelected(item.level)}
            >
              {item.available
                ? messages.practice.levelSummary(item.level, item.count)
                : messages.practice.levelUnavailable(item.level, item.count, MIN_PRACTICE_SENTENCES)}
            </button>
          ))}
        </div>
        {unavailable.length > 0 ? (
          <p className="muted small">
            {messages.practice.unavailableNote(MIN_PRACTICE_SENTENCES)}
          </p>
        ) : null}
        <button
          type="button"
          className="button button-primary"
          aria-label={messages.practice.start}
          disabled={!selectedAvailable}
          onClick={() => setActive(selected)}
        >
          {messages.practice.start}
        </button>
      </section>

      <section className="panel practice-info">
        <h2>{messages.practice.title}</h2>
        <p className="muted">{messages.practice.description}</p>
        <ul className="practice-level-list">
          {PRACTICE_LEVELS.map((level) => {
            const item = summary.find((entry) => entry.level === level)!
            return (
              <li key={level}>
                {item.available
                  ? messages.practice.levelSummary(level, item.count)
                  : messages.practice.levelUnavailable(level, item.count, MIN_PRACTICE_SENTENCES)}
              </li>
            )
          })}
        </ul>
      </section>
    </section>
  )
}

function PracticeQuiz({
  level,
  translationLanguage,
  onExit,
}: {
  level: PracticeLevel
  translationLanguage: TranslationLanguage
  onExit: () => void
}) {
  const { dictionary, study } = useServices()
  const { preferences } = useLanguage()
  const trail = useTrail()
  const gamification = useGamification()
  const voice = useLanguageVoice('ja')
  const [pool, setPool] = useState<VocabularyItem[] | null>(null)
  const [entries, setEntries] = useState<PracticeEntry[] | null>(null)
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [answers, setAnswers] = useState<QuizAnswer[]>([])
  const answersRef = useRef<QuizAnswer[]>([])
  const [finished, setFinished] = useState<{ partial: boolean } | null>(null)
  const finishedRef = useRef(false)

  useEffect(() => {
    let active = true
    dictionary
      .searchForStudy('ja', level, translationLanguage)
      .then((words) => {
        if (!active) return
        setPool(words)
        setEntries(buildEntries(level, translationLanguage, words))
      })
      .catch(() => {
        if (!active) return
        setPool([])
        setEntries([])
      })
    return () => {
      active = false
    }
  }, [dictionary, level, translationLanguage])

  if (entries === null || pool === null) {
    return (
      <section className="session">
        <div className="session-inner">
          <p className="muted">{messages.practice.loadingQuestions}</p>
          <button type="button" className="secondary" onClick={onExit}>
            {messages.practice.backToTrail}
          </button>
        </div>
      </section>
    )
  }

  if (entries.length === 0) {
    return (
      <section className="session">
        <div className="session-inner">
          <p className="muted">
            {pool.length === 0 ? messages.practice.dictionaryNeeded : messages.practice.empty}
          </p>
          <button type="button" className="secondary" onClick={onExit}>
            {messages.practice.backToTrail}
          </button>
        </div>
      </section>
    )
  }

  const total = entries.length
  const current = entries[index]
  const score = computeQuizScore(answers)
  const quiz = current.quiz
  const sentence = current.cloze.sentence
  const prompt = clozePrompt(sentence)
  const correct = selected !== null && selected === quiz.correctIndex

  const finish = (partial: boolean) => {
    if (finishedRef.current) return
    finishedRef.current = true
    const finalAnswers = answersRef.current
    if (finalAnswers.length > 0) {
      trail.recordQuizScore('practice', computeQuizScore(finalAnswers).percent)
      if (
        trail.ready &&
        !trail.state.phases.practice.completedLessons.includes(level)
      ) {
        trail.completeLesson('practice', level)
        if (gamification.visible) void gamification.award('lessonComplete')
      }
    }
    void study
      .finishQuiz({
        language: 'ja',
        level,
        mode: 'quiz',
        answers: finalAnswers,
        at: new Date(),
      })
      .catch(() => undefined)
    setFinished({ partial })
  }

  const restart = () => {
    if (!pool) return
    finishedRef.current = false
    answersRef.current = []
    setAnswers([])
    setIndex(0)
    setSelected(null)
    setFinished(null)
    setEntries(buildEntries(level, translationLanguage, pool))
  }

  if (finished) {
    return (
      <StudyResult
        partial={finished.partial}
        total={total}
        answers={answers}
        questions={entries.map((entry) => entry.quiz)}
        voice={voice}
        onRestart={restart}
        onExit={onExit}
      />
    )
  }

  const handleExit = () => {
    if (answersRef.current.length > 0) {
      finish(true)
      return
    }
    onExit()
  }

  const choose = (optionIndex: number) => {
    if (selected !== null) return
    const isCorrect = optionIndex === quiz.correctIndex
    setSelected(optionIndex)
    const nextAnswers = recordQuizAnswer(answersRef.current, {
      questionIndex: index,
      itemId: quiz.item.id,
      correct: isCorrect,
    })
    answersRef.current = nextAnswers
    setAnswers(nextAnswers)
    if (isCorrect && gamification.visible) void gamification.award('correct')
  }

  const advance = () => {
    if (index + 1 >= total) {
      finish(false)
      return
    }
    setIndex((value) => value + 1)
    setSelected(null)
  }

  const attribution = messages.practice.attribution(
    sentence.id,
    sentence.author || messages.practice.anonymousAuthor,
  )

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
            {messages.practice.quizTitle(level)} · {messages.practice.questionLabel}
          </p>

          <div className="study-card practice-card">
            <h2 className="prompt practice-prompt" lang="ja">
              {prompt.before}
              <span className="cloze-blank" aria-label={messages.practice.blank}>
                ＿＿＿
              </span>
              {prompt.after}
            </h2>
          </div>

          <QuizOptions
            question={quiz}
            targetSide={false}
            translationLanguage={translationLanguage}
            selected={selected}
            showFurigana={preferences.showFurigana}
            showRomaji={preferences.showRomaji}
            voice={voice}
            onChoose={choose}
          />

          {selected !== null ? (
            <div className={`feedback ${correct ? 'correct' : 'wrong'}`} role="status">
              <strong>{correct ? messages.study.correct : messages.study.wrong}</strong>
              {correct ? (
                <div className="practice-answer">
                  <p className="practice-complete" lang="ja">
                    {sentence.text}
                  </p>
                  {preferences.showFurigana ? (
                    <p className="practice-reading" lang="ja">
                      {sentence.reading}
                    </p>
                  ) : null}
                  <p className="practice-translation">{current.cloze.translation}</p>
                  <SpeakButton voice={voice} text={sentence.text} showWarning />
                </div>
              ) : (
                <div className="feedback-answer">
                  <span>{messages.study.answerWas(quiz.options[quiz.correctIndex] ?? '')}</span>
                </div>
              )}
              <p className="practice-attribution">{attribution}</p>
            </div>
          ) : null}
        </div>

        {selected !== null ? (
          <footer className="session-footer">
            <button type="button" className="primary session-continue" onClick={advance}>
              {messages.study.continue}
            </button>
          </footer>
        ) : null}
      </div>
    </section>
  )
}
