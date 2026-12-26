import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ChevronLeft, ChevronRight, Star } from 'lucide-react'
import { useLanguage } from '../language/useLanguage'
import { useTrail } from '../hooks/useTrail'
import { useKanjiProgress } from '../hooks/useKanjiProgress'
import { useWritingProgress } from '../hooks/useWritingProgress'
import { useLibrary } from '../hooks/useLibrary'
import { FEATURE_FLAGS } from '../../domain/features'
import {
  KANJI_LEVELS,
  getKanjiEntries,
  getKanjiLessons,
  type KanjiEntry,
  type KanjiLevel,
} from '../../domain/japanese/kanji'
import { kanjiProgressStatus } from '../../domain/japanese/kanji-progress'
import { trailPhasePercent } from '../../domain/japanese/trail'
import { kanjiVocabularyId } from '../kanji/kanjiVocabulary'
import { messages } from '../i18n'

const PAGE_SIZE = 24

function isKanjiLevel(value: string | null): value is KanjiLevel {
  return value !== null && (KANJI_LEVELS as readonly string[]).includes(value)
}

export function KanjiScreen() {
  const { language } = useLanguage()

  if (!FEATURE_FLAGS.japaneseTrail || language !== 'ja') {
    return <Navigate to="/overview" replace />
  }

  return <KanjiOverview />
}

function KanjiOverview() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const trail = useTrail()
  const progress = useKanjiProgress()
  const writing = useWritingProgress()
  const library = useLibrary()
  const [page, setPage] = useState(1)

  const levelParam = searchParams.get('level')
  const level: KanjiLevel = isKanjiLevel(levelParam) ? levelParam : 'N5'
  const entries = getKanjiEntries(level)
  const lessons = getKanjiLessons(level)
  const completed = new Set(trail.state.phases.kanji.completedLessons)
  const doneLessons = lessons.filter((lesson) => completed.has(lesson.id)).length
  const nextLesson = lessons.find((lesson) => !completed.has(lesson.id))
  const collected = entries.filter(
    (entry) => kanjiProgressStatus(progress.state, entry.kanji) !== 'new',
  ).length
  const collectedPercent = entries.length === 0 ? 0 : Math.round((collected / entries.length) * 100)
  const totalPages = Math.max(1, Math.ceil(entries.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const visible = entries.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const selectLevel = (next: KanjiLevel) => {
    setPage(1)
    setSearchParams({ level: next })
  }

  const toggleFavorite = (entry: KanjiEntry) => {
    library.toggleFavorite(kanjiVocabularyId(entry.kanji))
  }

  return (
    <section className="page kanji-page">
      <Link className="back-link" to="/trail">
        <ArrowLeft size={18} aria-hidden="true" />
        {messages.kanji.backToTrail}
      </Link>

      <header className="page-header">
        <h1>{messages.kanji.title}</h1>
        <p>{messages.kanji.description}</p>
      </header>

      <section className="panel kanji-overview-panel">
        <div className="kanji-levels" role="group" aria-label={messages.kanji.levelTabsLabel}>
          {KANJI_LEVELS.map((item) => (
            <button
              key={item}
              type="button"
              className={`kanji-level-tab${item === level ? ' is-active' : ''}`}
              aria-pressed={item === level}
              onClick={() => selectLevel(item)}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="kanji-summary">
          <span>{messages.kanji.collected(collected, entries.length)}</span>
          <span className="muted small">
            {messages.trail.percent(
              trail.ready ? trailPhasePercent(trail.state, 'kanji') : 0,
            )}
          </span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-label={messages.kanji.collected(collected, entries.length)}
          aria-valuemin={0}
          aria-valuemax={entries.length}
          aria-valuenow={collected}
        >
          <span style={{ width: `${collectedPercent}%` }} />
        </div>

        <div className="kanji-actions">
          <button
            type="button"
            className="button button-primary"
            disabled={collected === 0}
            onClick={() => navigate('/trail/kanji/review')}
          >
            {messages.kanji.reviewCollected}
          </button>
          {nextLesson ? (
            <Link
              className="button"
              to={`/trail/kanji/lesson/${level}/${nextLesson.id}`}
            >
              {messages.kanji.nextLesson} ·{' '}
              {messages.kanji.lessonTitle(level, nextLesson.index + 1)}
            </Link>
          ) : null}
        </div>
      </section>

      <section className="panel kanji-lessons-panel">
        <h2>{messages.kanji.lessonsTitle}</h2>
        <p className="muted">
          {messages.kanji.lessonsProgress(doneLessons, lessons.length)}
        </p>
      </section>

      {!progress.ready || !trail.ready ? (
        <p className="panel empty-note">{messages.kanji.loading}</p>
      ) : (
        <>
          <div className="kanji-grid">
            {visible.map((entry, index) => {
              const number = (currentPage - 1) * PAGE_SIZE + index + 1
              const status = kanjiProgressStatus(progress.state, entry.kanji)
              const favorite = library.favorites.has(kanjiVocabularyId(entry.kanji))
              return (
                <article className="kanji-card" key={entry.kanji}>
                  <div className="kanji-card-head">
                    <span className="kanji-card-number">{number}</span>
                    <button
                      type="button"
                      className={`kanji-star${favorite ? ' is-favorite' : ''}`}
                      aria-label={
                        favorite ? messages.kanji.favoriteRemove : messages.kanji.favoriteAdd
                      }
                      aria-pressed={favorite}
                      onClick={() => toggleFavorite(entry)}
                    >
                      <Star size={18} aria-hidden="true" fill={favorite ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                  <Link
                    className="kanji-card-body"
                    to={`/trail/kanji/${encodeURIComponent(entry.kanji)}`}
                    aria-label={messages.kanji.openDetail(entry.kanji)}
                    onClick={() => progress.mark(entry.kanji, 'learning')}
                  >
                    <span className="kanji-card-char" lang="ja">
                      {entry.kanji}
                    </span>
                    <span className="kanji-card-readings" lang="ja">
                      {entry.on.slice(0, 2).join(' ')}
                    </span>
                    <span className="kanji-card-readings" lang="ja">
                      {entry.kun.slice(0, 2).join(' ')}
                    </span>
                    <span className={`kanji-card-status is-${status}`}>
                      {messages.kanji.status[status]}
                    </span>
                    <span className="kanji-card-writing">
                      {messages.writing.writtenCorrect(writing.correctCount(entry.kanji))}
                    </span>
                  </Link>
                </article>
              )
            })}
          </div>

          <nav className="kanji-pagination" aria-label={messages.kanji.page(currentPage, totalPages)}>
            <button
              type="button"
              className="button"
              aria-label={messages.kanji.previousPage}
              disabled={currentPage === 1}
              onClick={() => setPage((current) => Math.max(1, Math.min(current, totalPages) - 1))}
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <span>{messages.kanji.page(currentPage, totalPages)}</span>
            <button
              type="button"
              className="button"
              aria-label={messages.kanji.nextPage}
              disabled={currentPage === totalPages}
              onClick={() =>
                setPage((current) => Math.min(totalPages, Math.min(current, totalPages) + 1))
              }
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </nav>
        </>
      )}
    </section>
  )
}
