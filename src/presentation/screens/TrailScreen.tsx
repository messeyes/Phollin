import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { ChevronRight, Lock, Check, Play } from 'lucide-react'
import { useLanguage } from '../language/useLanguage'
import { useTrail } from '../hooks/useTrail'
import { useGamification } from '../hooks/useGamification'
import { FEATURE_FLAGS } from '../../domain/features'
import {
  TRAIL_PHASES,
  trailPhasePercent,
  trailPhaseStatus,
  type TrailPhaseId,
} from '../../domain/japanese/trail'
import { messages } from '../i18n'

export function TrailScreen() {
  const navigate = useNavigate()
  const { language } = useLanguage()
  const trail = useTrail()
  const gamification = useGamification()
  const [confirmSkip, setConfirmSkip] = useState<TrailPhaseId | null>(null)

  if (!FEATURE_FLAGS.japaneseTrail || language !== 'ja') {
    return <Navigate to="/overview" replace />
  }

  const phaseLabel = (phase: TrailPhaseId) => messages.trail.phases[phase]
  const statusLabel = (phase: TrailPhaseId) => {
    const status = trailPhaseStatus(trail.state, phase)
    if (status === 'completed') return messages.trail.status.completed
    if (status === 'locked') return messages.trail.status.locked
    if (status === 'in-progress') return messages.trail.status.inProgress
    return messages.trail.status.available
  }

  return (
    <section className="page trail-page">
      <header className="page-header">
        <h1>{messages.pages.trail.title}</h1>
        <p>{messages.pages.trail.description}</p>
      </header>

      {gamification.visible && gamification.ready ? (
        <section className="panel trail-gamification" aria-label={messages.trail.xp}>
          <div className="trail-xp-row">
            <div>
              <span className="trail-xp-level">{messages.trail.level(gamification.level.level)}</span>
              <span className="muted small">
                {messages.trail.streak(gamification.streak)}
              </span>
            </div>
            <strong className="trail-xp-value">{gamification.xp.xp} XP</strong>
          </div>
          <div
            className="progress-track"
            role="progressbar"
            aria-label={messages.trail.xpProgressAria(
              gamification.level.current,
              gamification.level.needed,
            )}
            aria-valuemin={0}
            aria-valuemax={gamification.level.needed}
            aria-valuenow={gamification.level.current}
          >
            <span style={{ width: `${gamification.level.percent}%` }} />
          </div>
          <p className="muted small">
            {messages.trail.xpProgress(gamification.level.current, gamification.level.needed)}
          </p>
        </section>
      ) : null}

      {!trail.ready ? (
        <p className="panel empty-note">{messages.trail.loading}</p>
      ) : (
        <ol className="trail-map" aria-label={messages.trail.mapLabel}>
          {TRAIL_PHASES.map((phase, index) => {
            const status = trailPhaseStatus(trail.state, phase)
            const percent = trailPhasePercent(trail.state, phase)
            const locked = status === 'locked'
            const skipConfirming = confirmSkip === phase
            const openable =
              phase === 'hiragana' ||
              phase === 'katakana' ||
              phase === 'kanji' ||
              phase === 'practice' ||
              phase === 'review'
            return (
              <li key={phase} className={`trail-step trail-step-${status}`}>
                <div className="trail-connector" aria-hidden="true" />
                <article className={`panel trail-node${locked ? ' trail-node-locked' : ''}`}>
                  <div className="trail-node-head">
                    <span className="trail-node-number" aria-hidden="true">
                      {status === 'completed' ? (
                        <Check size={18} />
                      ) : locked ? (
                        <Lock size={16} />
                      ) : (
                        index + 1
                      )}
                    </span>
                    <div className="trail-node-title">
                      <h2 lang="ja">{phaseLabel(phase)}</h2>
                      <span className="trail-status">{statusLabel(phase)}</span>
                    </div>
                  </div>
                  <div
                    className="progress-track"
                    role="progressbar"
                    aria-label={messages.trail.progressAria(phaseLabel(phase))}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percent}
                  >
                    <span style={{ width: `${percent}%` }} />
                  </div>
                  <div className="trail-node-foot">
                    <span className="muted small">{messages.trail.percent(percent)}</span>
                    {!locked && openable ? (
                      <button
                        type="button"
                        className="button button-primary trail-open"
                        onClick={() =>
                          navigate(
                            phase === 'kanji'
                              ? '/trail/kanji'
                              : phase === 'practice'
                                ? '/trail/practice'
                                : phase === 'review'
                                  ? '/trail/review'
                                  : `/trail/kana/${phase}`,
                          )
                        }
                      >
                        {messages.trail.openPhase}
                      </button>
                    ) : null}
                    {!locked && status !== 'completed' ? (
                      <button
                        type="button"
                        className="button button-ghost trail-skip"
                        onClick={() => setConfirmSkip(phase)}
                      >
                        {messages.trail.skip}
                      </button>
                    ) : null}
                    {status !== 'locked' && status !== 'completed' ? (
                      <span className="trail-open-icon" aria-hidden="true">
                        <Play size={16} />
                      </span>
                    ) : status === 'completed' ? (
                      <span className="trail-open-icon" aria-hidden="true">
                        <ChevronRight size={18} />
                      </span>
                    ) : null}
                  </div>
                  {skipConfirming ? (
                    <div className="confirm-box" role="group" aria-label={messages.trail.skipConfirmTitle}>
                      <p>{messages.trail.skipConfirm(phaseLabel(phase))}</p>
                      <div className="confirm-actions">
                        <button
                          type="button"
                          className="button button-primary"
                          onClick={() => {
                            trail.skipPhase(phase)
                            setConfirmSkip(null)
                          }}
                        >
                          {messages.trail.skipConfirmButton}
                        </button>
                        <button
                          type="button"
                          className="button"
                          onClick={() => setConfirmSkip(null)}
                        >
                          {messages.trail.cancel}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </article>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
