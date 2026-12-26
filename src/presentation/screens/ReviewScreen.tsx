import { useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ArrowLeft, Check, RotateCw } from 'lucide-react'
import { useLanguage } from '../language/useLanguage'
import { useServices } from '../../app/useServices'
import { useProgress } from '../hooks/useProgress'
import { useGamification } from '../hooks/useGamification'
import { useLanguageVoice } from '../study/useLanguageVoice'
import { SpeakButton } from '../study/SpeakButton'
import { TargetText } from '../study/LanguageText'
import { FEATURE_FLAGS } from '../../domain/features'
import {
  getKanaItems,
  type KanaItem,
  type KanaScript,
} from '../../domain/japanese/kana'
import {
  getKanjiEntry,
  kanjiMeanings,
  kanjiReading,
  type KanjiEntry,
} from '../../domain/japanese/kanji'
import {
  JAPANESE_REVIEW_BUTTONS,
  dueReviewProgress,
  ratingForJapaneseReviewButton,
} from '../../domain/japanese/review'
import { speechText } from '../../domain/study/session'
import type { TranslationLanguage, VocabularyItem } from '../../domain/vocabulary'
import { messages } from '../i18n'

interface ReviewQueueItem {
  id: string
  kind: 'kana' | 'kanji' | 'vocabulary'
  prompt: string
  answer: string
  spoken: string
  readings?: string
  vocabulary?: VocabularyItem
  automatic?: boolean
}

function kanaFromId(id: string): { script: KanaScript; kana: string } | null {
  const match = /^kana:(hiragana|katakana):(.+)$/.exec(id)
  if (!match) return null
  return { script: match[1] as KanaScript, kana: match[2] }
}

function kanaItem(script: KanaScript, kana: string): KanaItem | undefined {
  return getKanaItems(script).find((item) => item.kana === kana)
}

function kanjiReadings(entry: KanjiEntry): string {
  const on = entry.on.length > 0 ? entry.on.join('、') : messages.kanji.noReading
  const kun = entry.kun.length > 0 ? entry.kun.join('、') : messages.kanji.noReading
  return `${messages.kanji.on}: ${on} · ${messages.kanji.kun}: ${kun}`
}

async function hydrateReviewQueue(
  progress: ReadonlyMap<string, import('../../domain/review').ReviewProgress>,
  today: string,
  translationLanguage: TranslationLanguage,
  ports: ReturnType<typeof useServices>['ports'],
): Promise<ReviewQueueItem[]> {
  const due = dueReviewProgress(progress, today)
  const hydrated = await Promise.all(
    due.map(async (entry): Promise<ReviewQueueItem | null> => {
      if (entry.id.startsWith('kana:')) {
        const parsed = kanaFromId(entry.id)
        if (!parsed) return null
        const item = kanaItem(parsed.script, parsed.kana)
        if (!item) return null
        return {
          id: entry.id,
          kind: 'kana',
          prompt: item.kana,
          answer: item.romaji,
          spoken: item.kana,
        }
      }
      if (entry.id.startsWith('kanji:')) {
        const character = entry.id.slice('kanji:'.length)
        const kanji = getKanjiEntry(character)
        if (!kanji) return null
        const meanings = kanjiMeanings(kanji, translationLanguage)
        return {
          id: entry.id,
          kind: 'kanji',
          prompt: kanji.kanji,
          answer:
            meanings.length > 0
              ? meanings.join(', ')
              : translationLanguage === 'pt'
                ? messages.kanji.noPortuguese
                : messages.kanji.noMeaning,
          readings: kanjiReadings(kanji),
          spoken: kanjiReading(kanji),
          automatic: translationLanguage === 'pt' && meanings.length > 0,
        }
      }
      if (entry.id.startsWith('ja:')) {
        const word = await ports.dictionary.getWordById(entry.id, translationLanguage)
        if (!word) return null
        return {
          id: entry.id,
          kind: 'vocabulary',
          prompt: word.lemma,
          answer: word.translations.join(', '),
          spoken: speechText(word),
          vocabulary: word,
          automatic:
            word.ptOrigin === 'automatica' &&
            (word.translationLanguage ?? 'pt') === 'pt',
        }
      }
      return null
    }),
  )
  return hydrated.filter((item): item is ReviewQueueItem => item !== null)
}

export function ReviewScreen() {
  const { language } = useLanguage()

  if (!FEATURE_FLAGS.japaneseTrail || language !== 'ja') {
    return <Navigate to="/overview" replace />
  }

  return <ReviewSession />
}

function ReviewSession() {
  const { ports } = useServices()
  const { preferences } = useLanguage()
  const progress = useProgress()
  const gamification = useGamification()
  const voice = useLanguageVoice('ja')
  const [queue, setQueue] = useState<ReviewQueueItem[] | null>(null)
  const [remaining, setRemaining] = useState<ReviewQueueItem[]>([])
  const [initialTotal, setInitialTotal] = useState(0)
  const [done, setDone] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const initialized = useRef(false)
  const translationLanguage = preferences.translationLanguage
  const today = ports.clock.today()

  useEffect(() => {
    if (!progress.ready || initialized.current) return
    initialized.current = true
    let active = true
    hydrateReviewQueue(progress.progress, today, translationLanguage, ports)
      .then((items) => {
        if (!active) return
        setQueue(items)
        setRemaining(items)
        setInitialTotal(items.length)
      })
      .catch(() => {
        if (active) {
          setQueue([])
          setRemaining([])
          setInitialTotal(0)
        }
      })
    return () => {
      active = false
    }
  }, [ports, progress.progress, progress.ready, today, translationLanguage])

  const current = remaining[0]
  const header = messages.review.today(done, initialTotal)
  const streakVisible = gamification.visible && gamification.ready

  const rate = (button: (typeof JAPANESE_REVIEW_BUTTONS)[number]) => {
    if (!current) return
    progress.record(current.id, ratingForJapaneseReviewButton(button), today, 'ja')
    if (gamification.visible) void gamification.award('review')
    setRemaining((items) => items.slice(1))
    setDone((value) => value + 1)
    setRevealed(false)
  }

  return (
    <section className="page review-page">
      <Link className="back-link" to="/trail">
        <ArrowLeft size={18} aria-hidden="true" />
        {messages.review.backToTrail}
      </Link>

      <header className="page-header">
        <h1>{messages.review.title}</h1>
        <p>{messages.review.description}</p>
      </header>

      <section className="panel review-summary">
        <strong>{header}</strong>
        {streakVisible ? (
          <span className="muted">{messages.review.streak(gamification.streak)}</span>
        ) : null}
      </section>

      {queue === null ? (
        <p className="panel empty-note">{messages.review.loading}</p>
      ) : initialTotal === 0 ? (
        <section className="panel review-finished">
          <Check size={28} aria-hidden="true" />
          <p className="review-finished-title">{messages.review.emptyTitle}</p>
          <p className="review-hint">{messages.review.emptyHint}</p>
        </section>
      ) : !current ? (
        <section className="panel review-finished">
          <Check size={28} aria-hidden="true" />
          <p className="review-finished-title">{messages.review.finishedTitle}</p>
          <p className="review-hint">{messages.review.finishedHint}</p>
        </section>
      ) : (
        <section className="panel review-smart" aria-live="polite">
          <p className="direction">{messages.review.kinds[current.kind]}</p>
          <button
            type="button"
            className={`review-smart-card${revealed ? ' is-revealed' : ''}`}
            aria-label={
              revealed
                ? `${messages.review.answerLabel}: ${current.answer}`
                : `${messages.review.flipHint}: ${current.prompt}`
            }
            onClick={() => setRevealed((value) => !value)}
          >
            <span className="review-smart-kind">{messages.review.kinds[current.kind]}</span>
            <span className="review-smart-prompt" lang="ja">
              {current.vocabulary ? (
                <TargetText item={current.vocabulary} />
              ) : (
                current.prompt
              )}
            </span>
            {revealed ? (
              <span className="review-smart-answer">
                <span className="review-smart-answer-label">
                  {messages.review.answerLabel}
                </span>
                <span lang={current.kind === 'kana' ? 'en' : translationLanguage}>
                  {current.answer}
                </span>
                {current.readings ? (
                  <span className="review-smart-readings" lang="ja">
                    {current.readings}
                  </span>
                ) : null}
                {current.automatic ? (
                  <span className="translation-origin">
                    {messages.dictionary.automaticTranslation}
                  </span>
                ) : null}
              </span>
            ) : (
              <span className="review-smart-hint">
                <RotateCw size={16} aria-hidden="true" />
                {messages.review.flipHint}
              </span>
            )}
          </button>

          {revealed ? (
            <>
              <SpeakButton voice={voice} text={current.spoken} showWarning />
              <div className="ratings review-ratings">
                {JAPANESE_REVIEW_BUTTONS.map((button) => (
                  <button
                    key={button}
                    type="button"
                    className={`rating rating-${button}`}
                    aria-label={messages.review.ratings[button]}
                    onClick={() => rate(button)}
                  >
                    {messages.review.ratings[button]}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <button
              type="button"
              className="primary session-action"
              aria-label={messages.review.showAnswer}
              onClick={() => setRevealed(true)}
            >
              {messages.review.showAnswer}
            </button>
          )}
        </section>
      )}
    </section>
  )
}
