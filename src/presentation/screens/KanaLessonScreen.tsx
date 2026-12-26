import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useLanguage } from '../language/useLanguage'
import { useTrail } from '../hooks/useTrail'
import { useGamification } from '../hooks/useGamification'
import { useWritingProgress } from '../hooks/useWritingProgress'
import { useProgress } from '../hooks/useProgress'
import { useServices } from '../../app/useServices'
import { kanaItemId } from '../kana/kanaQuiz'
import { useLanguageVoice } from '../study/useLanguageVoice'
import { SpeakButton } from '../study/SpeakButton'
import { FEATURE_FLAGS } from '../../domain/features'
import {
  getKanaLesson,
  getLessonItems,
  type KanaScript,
} from '../../domain/japanese/kana'
import { messages } from '../i18n'

function isKanaScript(value: string | undefined): value is KanaScript {
  return value === 'hiragana' || value === 'katakana'
}

export function KanaLessonScreen() {
  const { language } = useLanguage()
  const { script: scriptParam, lessonId } = useParams()

  if (!FEATURE_FLAGS.japaneseTrail || language !== 'ja') {
    return <Navigate to="/overview" replace />
  }
  if (!isKanaScript(scriptParam) || !lessonId || !getKanaLesson(scriptParam, lessonId)) {
    return <Navigate to="/trail" replace />
  }

  return <KanaLesson key={`${scriptParam}-${lessonId}`} script={scriptParam} lessonId={lessonId} />
}

function KanaLesson({ script, lessonId }: { script: KanaScript; lessonId: string }) {
  const navigate = useNavigate()
  const { ports } = useServices()
  const trail = useTrail()
  const gamification = useGamification()
  const writing = useWritingProgress()
  const reviewProgress = useProgress()
  const voice = useLanguageVoice('ja')
  const items = getLessonItems(script, lessonId)
  const [index, setIndex] = useState(0)

  if (items.length === 0) {
    return <Navigate to={`/trail/kana/${script}`} replace />
  }

  const item = items[index]
  const last = index + 1 >= items.length
  const label =
    messages.kana.lessons[lessonId as keyof typeof messages.kana.lessons] ?? lessonId
  const percent = Math.round(((index + 1) / items.length) * 100)
  const alreadyDone = trail.state.phases[script].completedLessons.includes(lessonId)

  const finish = () => {
    if (trail.ready && !alreadyDone) {
      trail.completeLesson(script, lessonId)
      if (gamification.visible) void gamification.award('lessonComplete')
    }
    if (reviewProgress.ready) {
      const today = ports.clock.today()
      for (const entry of items) {
        const id = kanaItemId(script, entry)
        if (!reviewProgress.progress.has(id)) {
          reviewProgress.record(id, 'good', today, 'ja')
        }
      }
    }
    navigate(`/trail/kana/${script}`)
  }

  return (
    <section className="page kana-page">
      <Link className="back-link" to={`/trail/kana/${script}`}>
        <ArrowLeft size={18} aria-hidden="true" />
        {messages.kana.backToPhase}
      </Link>

      <header className="page-header">
        <h1>{label}</h1>
        <p>
          {messages.trail.phases[script]} · {messages.kana.lessonProgress(index + 1, items.length)}
        </p>
      </header>

      <div
        className="progress-track"
        role="progressbar"
        aria-label={messages.kana.lessonProgress(index + 1, items.length)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <span style={{ width: `${percent}%` }} />
      </div>

      <article className="panel kana-card">
        <p className="kana-char" lang="ja" aria-label={`${item.kana}, ${item.romaji}`}>
          {item.kana}
        </p>
        <p className="kana-romaji" lang="en">
          {item.romaji}
        </p>
        <SpeakButton voice={voice} text={item.kana} showWarning className="kana-speak" />
        <p className="kana-hint">
          <strong>{messages.kana.pronunciation}:</strong>{' '}
          {messages.kana.hints[item.type](item.romaji)}
        </p>
        <p className="kana-writing-count muted small">
          {messages.writing.writtenCorrect(writing.correctCount(item.kana))}
        </p>
      </article>

      <div className="kana-nav">
        <button
          type="button"
          className="button"
          disabled={index === 0}
          onClick={() => setIndex((current) => Math.max(0, current - 1))}
        >
          <ArrowLeft size={18} aria-hidden="true" />
          {messages.kana.previous}
        </button>
        <button
          type="button"
          className="button button-primary"
          onClick={() => {
            if (last) {
              finish()
              return
            }
            setIndex((current) => current + 1)
          }}
        >
          {last ? messages.kana.finishLesson : messages.kana.next}
          {!last ? <ArrowRight size={18} aria-hidden="true" /> : null}
        </button>
      </div>

      <div className="kana-practice-links">
        <Link className="button button-ghost" to={`/trail/kana/${script}/quiz/${lessonId}`}>
          {messages.kana.quizLesson}
        </Link>
        {[...item.kana].length === 1 ? (
          <Link
            className="button button-primary"
            to={`/trail/writing/${encodeURIComponent(item.kana)}`}
            state={{ from: `/trail/kana/${script}/lesson/${lessonId}` }}
            aria-label={`${messages.writing.write}: ${item.kana}`}
          >
            {messages.writing.write}
          </Link>
        ) : null}
      </div>
    </section>
  )
}
