import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useLanguage } from '../language/useLanguage'
import { useServices } from '../../app/useServices'
import { useLanguageVoice } from '../study/useLanguageVoice'
import { SpeakButton } from '../study/SpeakButton'
import { TargetText } from '../study/LanguageText'
import { useKanjiProgress } from '../hooks/useKanjiProgress'
import { useWritingProgress } from '../hooks/useWritingProgress'
import { FEATURE_FLAGS } from '../../domain/features'
import {
  getKanjiEntry,
  getKanjiLevel,
  kanjiMeanings,
  kanjiReading,
  type KanjiEntry,
  type KanjiLevel,
} from '../../domain/japanese/kanji'
import { kanjiProgressStatus } from '../../domain/japanese/kanji-progress'
import type { VocabularyItem } from '../../domain/vocabulary'
import { messages } from '../i18n'

export function KanjiDetailScreen() {
  const { language } = useLanguage()
  const { character } = useParams()
  const entry = character ? getKanjiEntry(character) : undefined
  const level = character ? getKanjiLevel(character) : undefined

  if (!FEATURE_FLAGS.japaneseTrail || language !== 'ja') {
    return <Navigate to="/overview" replace />
  }
  if (!character || !entry || !level) {
    return <Navigate to="/trail/kanji" replace />
  }

  return <KanjiDetail key={character} character={character} entry={entry} level={level} />
}

function KanjiDetail({
  character,
  entry,
  level,
}: {
  character: string
  entry: KanjiEntry
  level: KanjiLevel
}) {
  const { dictionary } = useServices()
  const { preferences } = useLanguage()
  const voice = useLanguageVoice('ja')
  const progress = useKanjiProgress()
  const writing = useWritingProgress()
  const [examples, setExamples] = useState<VocabularyItem[] | null>(null)
  const status = kanjiProgressStatus(progress.state, character)
  const progressReady = progress.ready
  const markKanji = progress.mark
  const translationLanguage = preferences.translationLanguage
  const meanings = kanjiMeanings(entry, translationLanguage)

  useEffect(() => {
    if (progressReady && status === 'new') markKanji(character, 'learning')
  }, [character, markKanji, progressReady, status])

  useEffect(() => {
    let active = true
    dictionary
      .searchForStudy('ja', 'ALL', translationLanguage)
      .then((words) => {
        if (!active) return
        const matches = words.filter((word) => word.lemma.includes(character)).slice(0, 8)
        setExamples(matches)
      })
      .catch(() => {
        if (active) setExamples([])
      })
    return () => {
      active = false
    }
  }, [character, dictionary, translationLanguage])

  return (
    <section className="page kanji-page">
      <Link className="back-link" to={`/trail/kanji?level=${level}`}>
        <ArrowLeft size={18} aria-hidden="true" />
        {messages.kanji.backToKanji}
      </Link>

      <header className="page-header">
        <h1>{messages.kanji.title}</h1>
        <p>
          {messages.kanji.jlpt}: {level}
        </p>
      </header>

      <article className="panel kanji-detail">
        <div className="kanji-detail-hero">
          <span className="kanji-detail-char" lang="ja">
            {entry.kanji}
          </span>
          <span className={`kanji-card-status is-${status}`}>
            {messages.kanji.status[status]}
          </span>
          <div className="kanji-detail-actions">
            <SpeakButton voice={voice} text={kanjiReading(entry)} showWarning />
            <Link
              className="button button-primary"
              to={`/trail/writing/${encodeURIComponent(entry.kanji)}`}
              state={{ from: `/trail/kanji/${encodeURIComponent(entry.kanji)}` }}
              aria-label={`${messages.writing.write}: ${entry.kanji}`}
            >
              {messages.writing.write}
            </Link>
          </div>
          <span className="muted small">
            {messages.writing.writtenCorrect(writing.correctCount(entry.kanji))}
          </span>
        </div>

        <section className="kanji-detail-section">
          <h2>{messages.kanji.meaning}</h2>
          {meanings.length > 0 ? (
            <>
              <p>{meanings.join(', ')}</p>
              {translationLanguage === 'pt' ? (
                <span className="kanji-auto-tag">{messages.kanji.automaticTranslation}</span>
              ) : null}
            </>
          ) : (
            <p className="muted">
              {translationLanguage === 'pt'
                ? messages.kanji.noPortuguese
                : messages.kanji.noMeaning}
            </p>
          )}
        </section>

        <section className="kanji-detail-section">
          <h2>{messages.kanji.readings}</h2>
          <dl className="kanji-readings">
            <div>
              <dt>{messages.kanji.on}</dt>
              <dd lang="ja">{entry.on.length > 0 ? entry.on.join('、') : messages.kanji.noReading}</dd>
            </div>
            <div>
              <dt>{messages.kanji.kun}</dt>
              <dd lang="ja">{entry.kun.length > 0 ? entry.kun.join('、') : messages.kanji.noReading}</dd>
            </div>
          </dl>
        </section>

        <section className="kanji-detail-section">
          <h2>{messages.kanji.examples}</h2>
          {examples === null ? (
            <p className="muted">{messages.kanji.loading}</p>
          ) : examples.length === 0 ? (
            <p className="muted">{messages.kanji.noExamples}</p>
          ) : (
            <ul className="kanji-example-list">
              {examples.map((word) => (
                <li key={word.id} className="kanji-example">
                  <div>
                    <TargetText item={word} />
                    <p className="muted small">{word.translations.join(', ')}</p>
                  </div>
                  <SpeakButton voice={voice} text={word.reading ?? word.lemma} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </article>
    </section>
  )
}
