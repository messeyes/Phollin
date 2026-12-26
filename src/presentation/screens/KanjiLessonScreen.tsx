import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useLanguage } from '../language/useLanguage'
import { useTrail } from '../hooks/useTrail'
import { useGamification } from '../hooks/useGamification'
import { useKanjiProgress } from '../hooks/useKanjiProgress'
import { useProgress } from '../hooks/useProgress'
import { useServices } from '../../app/useServices'
import { useLanguageVoice } from '../study/useLanguageVoice'
import { SpeakButton } from '../study/SpeakButton'
import { FEATURE_FLAGS } from '../../domain/features'
import {
  KANJI_LEVELS,
  getKanjiLesson,
  kanjiMeanings,
  kanjiReading,
  type KanjiLevel,
} from '../../domain/japanese/kanji'
import { messages } from '../i18n'

function isKanjiLevel(value: string | undefined): value is KanjiLevel {
  return value !== undefined && (KANJI_LEVELS as readonly string[]).includes(value)
}

export function KanjiLessonScreen() {
  const { language } = useLanguage()
  const { level: levelParam, lessonId } = useParams()
  const lesson = isKanjiLevel(levelParam) && lessonId
    ? getKanjiLesson(levelParam, lessonId)
    : undefined

  if (!FEATURE_FLAGS.japaneseTrail || language !== 'ja') {
    return <Navigate to="/overview" replace />
  }
  if (!isKanjiLevel(levelParam) || !lesson) {
    return <Navigate to="/trail/kanji" replace />
  }

  return (
    <KanjiLesson
      key={`${levelParam}-${lesson.id}`}
      level={levelParam}
      lessonId={lesson.id}
    />
  )
}

function KanjiLesson({ level, lessonId }: { level: KanjiLevel; lessonId: string }) {
  const navigate = useNavigate()
  const { preferences } = useLanguage()
  const { ports } = useServices()
  const trail = useTrail()
  const gamification = useGamification()
  const progress = useKanjiProgress()
  const reviewProgress = useProgress()
  const voice = useLanguageVoice('ja')
  const lesson = getKanjiLesson(level, lessonId)
  const [index, setIndex] = useState(0)
  const entries = lesson?.entries ?? []

  if (!lesson || entries.length === 0) {
    return <Navigate to={`/trail/kanji?level=${level}`} replace />
  }

  const entry = entries[index]
  const last = index + 1 >= entries.length
  const percent = Math.round(((index + 1) / entries.length) * 100)
  const translationLanguage = preferences.translationLanguage
  const meanings = kanjiMeanings(entry, translationLanguage)
  const alreadyDone = trail.state.phases.kanji.completedLessons.includes(lesson.id)

  const finish = () => {
    progress.markMany(
      entries.map((item) => item.kanji),
      'learning',
    )
    if (trail.ready && !alreadyDone) {
      trail.completeLesson('kanji', lesson.id)
      if (gamification.visible) void gamification.award('lessonComplete')
    }
    if (reviewProgress.ready) {
      const today = ports.clock.today()
      for (const item of entries) {
        const id = `kanji:${item.kanji}`
        if (!reviewProgress.progress.has(id)) {
          reviewProgress.record(id, 'good', today, 'ja')
        }
      }
    }
    navigate(`/trail/kanji?level=${level}`)
  }

  return (
    <section className="page kanji-page">
      <Link className="back-link" to={`/trail/kanji?level=${level}`}>
        <ArrowLeft size={18} aria-hidden="true" />
        {messages.kanji.backToKanji}
      </Link>

      <header className="page-header">
        <h1>{messages.kanji.lessonTitle(level, lesson.index + 1)}</h1>
        <p>{messages.kanji.lessonProgress(index + 1, entries.length)}</p>
      </header>

      <div
        className="progress-track"
        role="progressbar"
        aria-label={messages.kanji.lessonProgress(index + 1, entries.length)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <span style={{ width: `${percent}%` }} />
      </div>

      <article className="panel kanji-lesson-card">
        <p className="kanji-detail-char" lang="ja">
          {entry.kanji}
        </p>
        <p className="kanji-lesson-meaning">
          {meanings.length > 0
            ? meanings.join(', ')
            : translationLanguage === 'pt'
              ? messages.kanji.noPortuguese
              : messages.kanji.noMeaning}
        </p>
        {translationLanguage === 'pt' && meanings.length > 0 ? (
          <span className="kanji-auto-tag">{messages.kanji.automaticTranslation}</span>
        ) : null}
        <p className="kanji-lesson-reading" lang="ja">
          {messages.kanji.on}: {entry.on.join('、') || messages.kanji.noReading}
        </p>
        <p className="kanji-lesson-reading" lang="ja">
          {messages.kanji.kun}: {entry.kun.join('、') || messages.kanji.noReading}
        </p>
        <SpeakButton voice={voice} text={kanjiReading(entry)} showWarning />
        <Link
          className="button button-ghost"
          to={`/trail/kanji/${encodeURIComponent(entry.kanji)}`}
        >
          {messages.kanji.openDetail(entry.kanji)}
        </Link>
      </article>

      <div className="kana-nav">
        <button
          type="button"
          className="button"
          disabled={index === 0}
          onClick={() => setIndex((current) => Math.max(0, current - 1))}
        >
          <ArrowLeft size={18} aria-hidden="true" />
          {messages.kanji.lessonPrevious}
        </button>
        <button
          type="button"
          className="button button-primary"
          onClick={() => {
            if (last) {
              finish()
              return
            }
            progress.mark(entry.kanji, 'learning')
            setIndex((current) => current + 1)
          }}
        >
          {last ? messages.kanji.lessonFinish : messages.kanji.lessonNext}
          {!last ? <ArrowRight size={18} aria-hidden="true" /> : null}
        </button>
      </div>
    </section>
  )
}
