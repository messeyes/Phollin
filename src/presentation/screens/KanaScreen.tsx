import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Clock, Shuffle } from 'lucide-react'
import { useLanguage } from '../language/useLanguage'
import { useTrail } from '../hooks/useTrail'
import { FEATURE_FLAGS } from '../../domain/features'
import {
  KANA_LESSONS,
  getLessonItems,
  type KanaScript,
} from '../../domain/japanese/kana'
import { trailPhasePercent } from '../../domain/japanese/trail'
import { messages } from '../i18n'

function isKanaScript(value: string | undefined): value is KanaScript {
  return value === 'hiragana' || value === 'katakana'
}

export function KanaScreen() {
  const { language } = useLanguage()
  const { script: scriptParam } = useParams()

  if (!FEATURE_FLAGS.japaneseTrail || language !== 'ja') {
    return <Navigate to="/overview" replace />
  }
  if (!isKanaScript(scriptParam)) {
    return <Navigate to="/trail" replace />
  }

  return <KanaOverview script={scriptParam} />
}

function KanaOverview({ script }: { script: KanaScript }) {
  const trail = useTrail()
  const phaseLabel = messages.trail.phases[script]
  const phase = trail.state.phases[script]
  const percent = trailPhasePercent(trail.state, script)
  const done = phase.completedLessons.length

  return (
    <section className="page kana-page">
      <Link className="back-link" to="/trail">
        <ArrowLeft size={18} aria-hidden="true" />
        {messages.kana.backToTrail}
      </Link>

      <header className="page-header">
        <h1 lang="ja">{phaseLabel}</h1>
        <p>{messages.kana.phaseTitle(phaseLabel)}</p>
      </header>

      {!trail.ready ? (
        <p className="panel empty-note">{messages.kana.loading}</p>
      ) : (
        <>
          <section className="panel kana-progress-panel">
            <div className="kana-progress-head">
              <span>{messages.kana.lessonsProgress(done, KANA_LESSONS.length)}</span>
              <strong>{messages.trail.percent(percent)}</strong>
            </div>
            <div
              className="progress-track"
              role="progressbar"
              aria-label={messages.trail.progressAria(phaseLabel)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
            >
              <span style={{ width: `${percent}%` }} />
            </div>
            <div className="kana-actions">
              <Link className="button button-primary" to={`/trail/kana/${script}/quiz/all`}>
                {messages.kana.quizPhase}
              </Link>
              <Link className="button" to={`/trail/kana/${script}/pair`}>
                <Shuffle size={18} aria-hidden="true" />
                {messages.kana.pair.title}
              </Link>
            </div>
          </section>

          <section className="panel">
            <h2>{messages.kana.lessonsTitle}</h2>
            <div className="kana-lesson-grid">
              {KANA_LESSONS.map((lesson) => {
                const items = getLessonItems(script, lesson.id)
                const completed = phase.completedLessons.includes(lesson.id)
                const label = messages.kana.lessons[lesson.id as keyof typeof messages.kana.lessons]
                return (
                  <Link
                    key={lesson.id}
                    className={`kana-lesson-card${completed ? ' is-complete' : ''}`}
                    to={`/trail/kana/${script}/lesson/${lesson.id}`}
                    aria-label={`${label}: ${messages.kana.openLesson}`}
                  >
                    <span className="kana-lesson-state" aria-hidden="true">
                      {completed ? <Check size={18} /> : <Clock size={16} />}
                    </span>
                    <span className="kana-lesson-label">{label}</span>
                    <span className="kana-lesson-chars" lang="ja">
                      {items.map((item) => item.kana).join(' ')}
                    </span>
                    <span className="kana-lesson-foot">
                      {completed ? messages.kana.completedLesson : messages.kana.openLesson}
                    </span>
                  </Link>
                )
              })}
            </div>
          </section>
        </>
      )}
    </section>
  )
}
