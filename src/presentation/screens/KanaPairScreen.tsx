import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft, RotateCcw } from 'lucide-react'
import { useLanguage } from '../language/useLanguage'
import { useGamification } from '../hooks/useGamification'
import { FEATURE_FLAGS } from '../../domain/features'
import { getKanaItems, type KanaItem, type KanaScript } from '../../domain/japanese/kana'
import { shuffle } from '../../domain/study/selection'
import { messages } from '../i18n'

const PAIR_COUNT = 6

interface Pair {
  kana: string
  romaji: string
}

type Selection = { kind: 'kana' | 'romaji'; value: string }

function isKanaScript(value: string | undefined): value is KanaScript {
  return value === 'hiragana' || value === 'katakana'
}

function pickPairs(script: KanaScript): Pair[] {
  const byRomaji = new Map<string, KanaItem>()
  for (const item of shuffle(getKanaItems(script))) {
    if (!byRomaji.has(item.romaji)) byRomaji.set(item.romaji, item)
  }
  return shuffle([...byRomaji.values()])
    .slice(0, PAIR_COUNT)
    .map((item) => ({ kana: item.kana, romaji: item.romaji }))
}

export function KanaPairScreen() {
  const { language } = useLanguage()
  const { script: scriptParam } = useParams()

  if (!FEATURE_FLAGS.japaneseTrail || language !== 'ja') {
    return <Navigate to="/overview" replace />
  }
  if (!isKanaScript(scriptParam)) {
    return <Navigate to="/trail" replace />
  }

  return <KanaPair key={scriptParam} script={scriptParam} />
}

function KanaPair({ script }: { script: KanaScript }) {
  const gamification = useGamification()
  const [pairs, setPairs] = useState<Pair[]>(() => pickPairs(script))
  const [matched, setMatched] = useState<Set<string>>(() => new Set())
  const [selection, setSelection] = useState<Selection | null>(null)
  const [errors, setErrors] = useState(0)
  const [seconds, setSeconds] = useState(0)
  const [feedback, setFeedback] = useState('')
  const kanaColumn = useMemo(() => shuffle(pairs), [pairs])
  const romajiColumn = useMemo(() => shuffle(pairs), [pairs])
  const finished = matched.size >= pairs.length
  const percent = Math.round((matched.size / pairs.length) * 100)

  useEffect(() => {
    if (finished) return
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [finished])

  const check = (selectedKana: string, clickedKana: string) => {
    const expected = pairs.find((pair) => pair.kana === selectedKana)?.romaji
    const clicked = pairs.find((pair) => pair.kana === clickedKana)?.romaji
    if (expected && expected === clicked) {
      setMatched((current) => new Set(current).add(clickedKana))
      setSelection(null)
      setFeedback(messages.kana.pair.feedbackCorrect)
      if (gamification.visible) void gamification.award('correct')
      return
    }
    setErrors((current) => current + 1)
    setSelection(null)
    setFeedback(messages.kana.pair.feedbackWrong)
  }

  const selectKana = (kana: string) => {
    if (matched.has(kana)) return
    if (selection?.kind === 'romaji') {
      const kanaForRomaji = pairs.find((pair) => pair.romaji === selection.value)?.kana
      if (kanaForRomaji) check(kanaForRomaji, kana)
      return
    }
    setSelection({ kind: 'kana', value: kana })
  }

  const selectRomaji = (romaji: string) => {
    const kana = pairs.find((pair) => pair.romaji === romaji)?.kana
    if (!kana || matched.has(kana)) return
    if (selection?.kind === 'kana') {
      check(selection.value, kana)
      return
    }
    setSelection({ kind: 'romaji', value: romaji })
  }

  const restart = () => {
    setPairs(pickPairs(script))
    setMatched(new Set())
    setSelection(null)
    setErrors(0)
    setSeconds(0)
    setFeedback('')
  }

  return (
    <section className="page kana-page">
      <Link className="back-link" to={`/trail/kana/${script}`}>
        <ArrowLeft size={18} aria-hidden="true" />
        {messages.kana.backToPhase}
      </Link>

      <header className="page-header">
        <h1>{messages.kana.pair.title}</h1>
        <p>{messages.kana.pair.instructions}</p>
      </header>

      <section className="panel kana-pair-panel">
        <div className="kana-pair-stats">
          <span>{messages.kana.pair.time(seconds)}</span>
          <span>{messages.kana.pair.errors(errors)}</span>
          <span>{messages.kana.pair.progress(matched.size, pairs.length)}</span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-label={messages.kana.pair.progress(matched.size, pairs.length)}
          aria-valuemin={0}
          aria-valuemax={pairs.length}
          aria-valuenow={matched.size}
        >
          <span style={{ width: `${percent}%` }} />
        </div>

        {finished ? (
          <div className="kana-pair-done" role="status">
            <strong>{messages.kana.pair.done}</strong>
            <p>
              {messages.kana.pair.time(seconds)} · {messages.kana.pair.errors(errors)}
            </p>
            <div className="kana-actions">
              <button type="button" className="button button-primary" onClick={restart}>
                <RotateCcw size={18} aria-hidden="true" />
                {messages.kana.pair.restart}
              </button>
              <Link className="button" to={`/trail/kana/${script}`}>
                {messages.kana.backToPhase}
              </Link>
            </div>
          </div>
        ) : (
          <div className="kana-pair-grid">
            <p className="kana-pair-column-title">{messages.kana.pair.kanaColumn}</p>
            <p className="kana-pair-column-title">{messages.kana.pair.romajiColumn}</p>
            {kanaColumn.map((pair, rowIndex) => {
              const romajiPair = romajiColumn[rowIndex]
              const kanaDone = matched.has(pair.kana)
              const romajiKana = pairs.find((entry) => entry.romaji === romajiPair.romaji)?.kana
              const romajiDone = romajiKana ? matched.has(romajiKana) : false
              return (
                <div key={pair.kana} className="kana-pair-row">
                  <button
                    type="button"
                    className={`kana-pair-tile${kanaDone ? ' is-matched' : ''}${
                      selection?.kind === 'kana' && selection.value === pair.kana ? ' is-selected' : ''
                    }`}
                    lang="ja"
                    disabled={kanaDone}
                    aria-pressed={selection?.kind === 'kana' && selection.value === pair.kana}
                    aria-label={`${messages.kana.pair.kanaColumn}: ${pair.kana}`}
                    onClick={() => selectKana(pair.kana)}
                  >
                    {pair.kana}
                  </button>
                  <button
                    type="button"
                    className={`kana-pair-tile${romajiDone ? ' is-matched' : ''}${
                      selection?.kind === 'romaji' && selection.value === romajiPair.romaji
                        ? ' is-selected'
                        : ''
                    }`}
                    disabled={romajiDone}
                    aria-pressed={
                      selection?.kind === 'romaji' && selection.value === romajiPair.romaji
                    }
                    aria-label={`${messages.kana.pair.romajiColumn}: ${romajiPair.romaji}`}
                    onClick={() => selectRomaji(romajiPair.romaji)}
                  >
                    {romajiPair.romaji}
                  </button>
                </div>
              )
            })}
          </div>
        )}
        <p className="sr-only" role="status" aria-live="polite">
          {feedback}
        </p>
      </section>
    </section>
  )
}
