import { useState } from 'react'
import { recordStudyActivity } from '../data/planner-store'
import { useLibrary } from '../data/useLibrary'
import { useProgress } from '../data/useProgress'
import { todayLocal } from '../domain/dates'
import { messages } from '../i18n'
import { buildDailySession, buildFreeSession, type SessionCard } from '../study/session'
import { StudySession, type StudyMode } from '../study/StudySession'
import { useFrenchVoice } from '../study/useFrenchVoice'

interface RunningSession {
  mode: StudyMode
  cards: SessionCard[]
}

export function StudyScreen() {
  const { progress, ready, record } = useProgress()
  const library = useLibrary()
  const voice = useFrenchVoice()
  const [running, setRunning] = useState<RunningSession | null>(null)
  const [summary, setSummary] = useState<{ mode: StudyMode; count: number } | null>(null)

  if (!ready || !library.ready) {
    return <p className="muted">{messages.study.loading}</p>
  }

  if (running) {
    return (
      <StudySession
        mode={running.mode}
        cards={running.cards}
        voice={voice}
        onAnswer={(itemId, rating) => record(itemId, rating, todayLocal())}
        onActivity={() => void recordStudyActivity(todayLocal())}
        onFinish={(count) => {
          setSummary({ mode: running.mode, count })
          setRunning(null)
        }}
        onExit={() => setRunning(null)}
      />
    )
  }

  if (summary) {
    return (
      <section className="study">
        <h1>{summary.mode === 'free' ? messages.study.freeDone : messages.study.reviewDone}</h1>
        <div className="study-card">
          <p className="answer">{messages.study.answered(summary.count)}</p>
        </div>
        <button className="primary" onClick={() => setSummary(null)}>
          {messages.study.back}
        </button>
      </section>
    )
  }

  const today = todayLocal()
  const daily = buildDailySession(library.vocabulary, progress, today)
  const dueCount = daily.filter((card) => progress.has(card.item.id)).length
  const newCount = daily.length - dueCount

  const start = (mode: StudyMode, cards: SessionCard[]) => {
    setSummary(null)
    setRunning({ mode, cards })
  }

  return (
    <section className="study">
      <h1>{messages.study.title}</h1>

      <div className="stats">
        <div className="stat">
          <strong>{dueCount}</strong>
          <span>{messages.study.due}</span>
        </div>
        <div className="stat">
          <strong>{newCount}</strong>
          <span>{messages.study.newCards}</span>
        </div>
      </div>

      {!voice.supported ? (
        <p className="notice">{messages.study.voiceUnsupported}</p>
      ) : voice.checked && !voice.available ? (
        <p className="notice">{messages.study.voiceUnavailable}</p>
      ) : null}

      {daily.length > 0 ? (
        <div className="actions">
          <button className="primary" onClick={() => start('review', daily)}>
            {messages.study.review}
          </button>
          <button className="secondary" onClick={() => start('quiz', daily)}>
            {messages.study.quiz}
          </button>
        </div>
      ) : (
        <p className="done">{messages.study.allDone}</p>
      )}

      <div className="free-block">
        <button
          className="secondary"
          onClick={() => start('free', buildFreeSession(library.vocabulary))}
        >
          {messages.study.free}
        </button>
        <p className="muted small">{messages.study.freeHint}</p>
      </div>
    </section>
  )
}
