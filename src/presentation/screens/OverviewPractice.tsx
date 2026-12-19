import { Sparkles } from 'lucide-react'
import { messages } from '../i18n'
import { formatDictionarySize } from '../hooks/useDictionaryInstall'

interface OverviewPracticeProps {
  ready: boolean
  installed: boolean | null
  languageName: string
  estimatedSize: number | null
  busy: boolean
  onInstall: () => void
  onStart: (mode: 'quiz' | 'free') => void | Promise<void>
}

export function OverviewPractice({
  ready,
  installed,
  languageName,
  estimatedSize,
  busy,
  onInstall,
  onStart,
}: OverviewPracticeProps) {
  const text = messages.overview
  return (
    <section className="panel practice-panel" aria-labelledby="practice-title">
      <header className="panel-heading">
        <div>
          <h2 id="practice-title">{text.practiceTitle}</h2>
          <p>{text.practiceHint}</p>
        </div>
        <Sparkles size={20} aria-hidden="true" />
      </header>

      {ready && !installed ? (
        <>
          <p>{messages.dictionary.needForStudy(languageName)}</p>
          {estimatedSize !== null ? (
            <p className="muted small">
              {messages.dictionary.estimatedSize(formatDictionarySize(estimatedSize))}
            </p>
          ) : null}
          <button type="button" className="primary" onClick={onInstall}>
            {messages.dictionary.installDictionary}
          </button>
        </>
      ) : (
        <>
          <div className="practice-actions">
            <button
              className="primary"
              disabled={busy || !ready || !installed}
              onClick={() => void onStart('quiz')}
            >
              {messages.study.quiz}
            </button>
            <button
              className="secondary"
              disabled={busy || !ready || !installed}
              onClick={() => void onStart('free')}
            >
              {messages.study.free}
            </button>
          </div>
          <p className="muted small">{messages.study.freeHint}</p>
        </>
      )}
    </section>
  )
}
