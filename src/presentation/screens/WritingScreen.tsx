import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Eraser, Lightbulb, RotateCcw, SkipForward, Undo2 } from 'lucide-react'
import { useLanguage } from '../language/useLanguage'
import { useServices } from '../../app/useServices'
import { useGamification } from '../hooks/useGamification'
import { useWritingProgress } from '../hooks/useWritingProgress'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { FEATURE_FLAGS } from '../../domain/features'
import {
  STROKE_VIEWBOX,
  evaluateStrokeAttempt,
  sampleStrokePoints,
  type StrokeAttemptIssue,
  type StrokeData,
} from '../../domain/japanese/strokes'
import {
  applyStrokeResult,
  beginPointer,
  cancelPointer,
  clearDrawing,
  dismissWrong,
  finishPointer,
  initialDrawingState,
  isPalmPointer,
  movePointer,
  showHint,
  svgPathFromPoints,
  undoDrawing,
  type DrawingState,
  type DrawingViewport,
  type PointerEventLike,
} from '../writing/drawing'
import { messages } from '../i18n'

type WritingMode = 'order' | 'trace' | 'memory'
type Speed = 'slow' | 'normal' | 'fast'

const SPEEDS: Record<Speed, number> = { slow: 0.5, normal: 1, fast: 2 }
const BASE_STROKE_SECONDS = 0.85

function issueText(issue: StrokeAttemptIssue): string {
  if (issue === 'correct') return messages.writing.strokeCorrect
  if (issue === 'too-short') return messages.writing.errorTooShort
  if (issue === 'inverted') return messages.writing.errorInverted
  if (issue === 'wrong-order') return messages.writing.errorWrongOrder
  return messages.writing.errorWrongShape
}

function toViewport(rect: DOMRect): DrawingViewport {
  return {
    left: rect.left,
    top: rect.top,
    width: Math.max(rect.width, 1),
    height: Math.max(rect.height, 1),
    viewBox: STROKE_VIEWBOX,
  }
}

function pointerLike(event: ReactPointerEvent<SVGSVGElement>): PointerEventLike {
  return {
    pointerId: event.pointerId,
    pointerType: event.pointerType,
    isPrimary: event.isPrimary,
    clientX: event.clientX,
    clientY: event.clientY,
  }
}

export function WritingScreen() {
  const { language } = useLanguage()
  const { character } = useParams()

  if (!FEATURE_FLAGS.japaneseTrail || language !== 'ja') {
    return <Navigate to="/overview" replace />
  }
  if (!character || [...character].length !== 1) {
    return <Navigate to="/trail" replace />
  }

  return <WritingSession key={character} character={character} />
}

function WritingSession({ character }: { character: string }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { writing } = useServices()
  const writingProgress = useWritingProgress()
  const gamification = useGamification()
  const reducedMotion = usePrefersReducedMotion()
  const stageRef = useRef<SVGSVGElement>(null)
  const stageWrapRef = useRef<HTMLDivElement>(null)
  const [canvasSize, setCanvasSize] = useState(0)
  const [strokeData, setStrokeData] = useState<StrokeData | null | undefined>(undefined)
  const [mode, setMode] = useState<WritingMode>('trace')
  const [paused, setPaused] = useState(false)
  const [speed, setSpeed] = useState<Speed>('normal')
  const [replayKey, setReplayKey] = useState(0)
  const [showNumbers, setShowNumbers] = useState(true)
  const [drawing, setDrawing] = useState<DrawingState>(initialDrawingState)
  const drawingRef = useRef(drawing)

  const returnTo =
    typeof (location.state as { from?: unknown } | null)?.from === 'string'
      ? ((location.state as { from: string }).from)
      : '/trail'

  useEffect(() => {
    let active = true
    writing
      .loadStroke(character)
      .then((loaded) => {
        if (active) setStrokeData(loaded)
      })
      .catch(() => {
        if (active) setStrokeData(null)
      })
    return () => {
      active = false
    }
  }, [character, writing])

  useEffect(() => {
    const node = stageWrapRef.current
    if (!node || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width
      if (typeof width === 'number') setCanvasSize(width)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [strokeData])

  useEffect(() => {
    if (!drawing.wrongStroke) return undefined
    const timer = window.setTimeout(() => {
      const next = dismissWrong(drawingRef.current)
      drawingRef.current = next
      setDrawing(next)
    }, 420)
    return () => window.clearTimeout(timer)
  }, [drawing.wrongStroke])

  const update = useCallback((reducer: (current: DrawingState) => DrawingState) => {
    const next = reducer(drawingRef.current)
    if (next === drawingRef.current) return
    drawingRef.current = next
    setDrawing(next)
  }, [])

  const references = useMemo(
    () => (strokeData ? sampleStrokePoints(strokeData) : []),
    [strokeData],
  )
  const total = references.length
  const done = total > 0 && drawing.attemptIndex >= total
  const strokeWidth =
    canvasSize > 0 ? Math.max(2.6, Math.min(4.4, 2.6 + canvasSize / 260)) : 3.2
  const strokeSeconds = BASE_STROKE_SECONDS / SPEEDS[speed]
  const altText = messages.writing.altText(character, total)
  const progressPercent = total === 0 ? 0 : Math.min(100, (drawing.attemptIndex / total) * 100)

  const resetDrawing = useCallback(() => {
    drawingRef.current = clearDrawing()
    setDrawing(drawingRef.current)
  }, [])

  const changeMode = (nextMode: WritingMode) => {
    if (nextMode === mode) return
    setMode(nextMode)
    resetDrawing()
    setPaused(false)
    setReplayKey((value) => value + 1)
    setShowNumbers(true)
  }

  const getViewport = () => {
    const rect = stageRef.current?.getBoundingClientRect()
    return rect ? toViewport(rect) : null
  }

  const handlePointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (mode === 'order' || done) return
    const eventLike = pointerLike(event)
    if (drawingRef.current.pointerId !== null || isPalmPointer(eventLike)) return
    const viewport = getViewport()
    if (!viewport) return
    event.preventDefault()
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Pointer capture may be unavailable in some embedded browsers.
    }
    update((state) => beginPointer(state, eventLike, viewport))
  }

  const handlePointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (mode === 'order' || drawingRef.current.pointerId !== event.pointerId) return
    const viewport = getViewport()
    if (!viewport) return
    event.preventDefault()
    update((state) => movePointer(state, pointerLike(event), viewport))
  }

  const handlePointerUp = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (mode === 'order' || drawingRef.current.pointerId !== event.pointerId) return
    const viewport = getViewport()
    if (!viewport) return
    event.preventDefault()
    const finished = finishPointer(drawingRef.current, pointerLike(event), viewport)
    if (!finished.stroke) {
      drawingRef.current = finished.state
      setDrawing(finished.state)
      return
    }
    const attemptIndex = finished.state.attemptIndex
    const result = evaluateStrokeAttempt(finished.stroke, references, attemptIndex)
    const next = applyStrokeResult(
      finished.state,
      finished.stroke,
      result,
      mode === 'memory' ? 'memory' : 'trace',
    )
    drawingRef.current = next
    setDrawing(next)

    if (result.ok) {
      writingProgress.recordStroke(character)
      const completed = next.attemptIndex >= total
      if (completed) writingProgress.recordCharacter(character)
      if (gamification.visible) {
        void (async () => {
          await gamification.award('strokeCorrect')
          if (completed) await gamification.award('characterComplete')
        })()
      }
    } else {
      writingProgress.recordAttempt(character)
    }
  }

  const handlePointerCancel = (event: ReactPointerEvent<SVGSVGElement>) => {
    update((state) => cancelPointer(state, event.pointerId))
  }

  const handleUndo = () => {
    if (mode === 'order') return
    update(undoDrawing)
  }

  const handleClear = () => {
    if (mode === 'order') {
      setPaused(false)
      setReplayKey((value) => value + 1)
      return
    }
    resetDrawing()
  }

  const handleHint = () => {
    if (mode === 'order') {
      setShowNumbers((value) => !value)
      return
    }
    update(showHint)
  }

  const currentGuide = references[drawing.attemptIndex]
  const hintStart = drawing.hintVisible && currentGuide ? currentGuide[0] : null
  const lastMessage = drawing.lastIssue ? issueText(drawing.lastIssue) : ''

  return (
    <section className="page writing-page">
      <Link className="back-link" to={returnTo} aria-label={messages.writing.back}>
        <ArrowLeft size={18} aria-hidden="true" />
        {messages.writing.back}
      </Link>

      <header className="page-header">
        <h1>{messages.writing.title(character)}</h1>
        <p>
          {messages.writing.strokeCount(total)} ·{' '}
          {messages.writing.writtenCorrect(writingProgress.correctCount(character))}
        </p>
      </header>

      {strokeData === undefined ? (
        <p className="panel empty-note">{messages.writing.loading}</p>
      ) : strokeData === null ? (
        <p className="panel empty-note">{messages.writing.unavailable}</p>
      ) : (
        <>
          <div
            className="writing-modes"
            role="group"
            aria-label={messages.writing.modeLabel}
          >
            {(['order', 'trace', 'memory'] as const).map((entry) => (
              <button
                key={entry}
                type="button"
                className={`button writing-mode${mode === entry ? ' is-active' : ''}`}
                aria-label={messages.writing.modes[entry]}
                aria-pressed={mode === entry}
                onClick={() => changeMode(entry)}
              >
                {messages.writing.modes[entry]}
              </button>
            ))}
          </div>
          <p className="muted writing-description">{messages.writing.descriptions[mode]}</p>

          {mode === 'order' ? (
            <div className="writing-order-controls">
              <button
                type="button"
                className="button"
                aria-label={paused ? messages.writing.resume : messages.writing.pause}
                onClick={() => setPaused((value) => !value)}
              >
                {paused ? messages.writing.resume : messages.writing.pause}
              </button>
              <button
                type="button"
                className="button"
                aria-label={messages.writing.replay}
                onClick={() => {
                  setPaused(false)
                  setReplayKey((value) => value + 1)
                }}
              >
                <RotateCcw size={18} aria-hidden="true" />
                {messages.writing.replay}
              </button>
              <div
                className="writing-speed"
                role="group"
                aria-label={messages.writing.speedLabel}
              >
                {(['slow', 'normal', 'fast'] as const).map((entry) => (
                  <button
                    key={entry}
                    type="button"
                    className={`button writing-speed-button${speed === entry ? ' is-active' : ''}`}
                    aria-label={`${messages.writing.speedLabel}: ${messages.writing.speeds[entry]}`}
                    aria-pressed={speed === entry}
                    onClick={() => {
                      setSpeed(entry)
                      setPaused(false)
                      setReplayKey((value) => value + 1)
                    }}
                  >
                    {messages.writing.speeds[entry]}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div
              className="progress-track"
              role="progressbar"
              aria-label={messages.writing.progress(drawing.attemptIndex, total)}
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={Math.min(drawing.attemptIndex, total)}
            >
              <span style={{ width: `${progressPercent}%` }} />
            </div>
          )}

          <div className="writing-stage-wrap" ref={stageWrapRef}>
            {mode === 'order' ? (
              <svg
                ref={stageRef}
                className="writing-stage"
                viewBox={`0 0 ${STROKE_VIEWBOX} ${STROKE_VIEWBOX}`}
                role="img"
                aria-label={messages.writing.previewLabel(character, total)}
              >
                <title>{altText}</title>
                <rect className="writing-hit" x="0" y="0" width={STROKE_VIEWBOX} height={STROKE_VIEWBOX} />
                <line className="writing-grid" x1="54.5" y1="0" x2="54.5" y2="109" />
                <line className="writing-grid" x1="0" y1="54.5" x2="109" y2="54.5" />
                {strokeData.strokes.map((d, index) => (
                  <path
                    key={`${replayKey}-${index}`}
                    d={d}
                    pathLength={1}
                    className={`writing-order-stroke${
                      reducedMotion ? '' : ' is-animated'
                    }`}
                    strokeWidth={strokeWidth}
                    style={
                      reducedMotion
                        ? undefined
                        : {
                            animationDelay: `${index * strokeSeconds}s`,
                            animationDuration: `${strokeSeconds}s`,
                            animationPlayState: paused ? 'paused' : 'running',
                          }
                    }
                  />
                ))}
                {showNumbers
                  ? references.map((points, index) => {
                      const start = points[0]
                      if (!start) return null
                      return (
                        <text
                          key={index}
                          className="writing-number"
                          x={Math.min(101, start.x + 1.5)}
                          y={Math.max(7, start.y - 2)}
                        >
                          {index + 1}
                        </text>
                      )
                    })
                  : null}
              </svg>
            ) : (
              <svg
                ref={stageRef}
                className="writing-stage"
                viewBox={`0 0 ${STROKE_VIEWBOX} ${STROKE_VIEWBOX}`}
                role="img"
                aria-label={messages.writing.stageAria(character, total)}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerCancel}
              >
                <title>{altText}</title>
                <rect className="writing-hit" x="0" y="0" width={STROKE_VIEWBOX} height={STROKE_VIEWBOX} />
                <line className="writing-grid" x1="54.5" y1="0" x2="54.5" y2="109" />
                <line className="writing-grid" x1="0" y1="54.5" x2="109" y2="54.5" />
                {mode === 'trace'
                  ? strokeData.strokes.map((d, index) => (
                      <path
                        key={index}
                        d={d}
                        className={`writing-guide${
                          drawing.hintVisible && index === drawing.attemptIndex ? ' is-hint' : ''
                        }`}
                        strokeWidth={strokeWidth}
                      />
                    ))
                  : null}
                {mode === 'memory' &&
                drawing.hintVisible &&
                strokeData.strokes[drawing.attemptIndex] ? (
                  <path
                    d={strokeData.strokes[drawing.attemptIndex]}
                    className="writing-guide is-hint"
                    strokeWidth={strokeWidth}
                  />
                ) : null}
                {hintStart ? (
                  <circle
                    className="writing-hint-start"
                    cx={hintStart.x}
                    cy={hintStart.y}
                    r={2.8}
                  />
                ) : null}
                {drawing.accepted.map((points, index) => (
                  <path
                    key={index}
                    d={svgPathFromPoints(points)}
                    className="writing-ink"
                    strokeWidth={strokeWidth}
                  />
                ))}
                {drawing.current.length === 1 ? (
                  <circle
                    className="writing-ink"
                    cx={drawing.current[0].x}
                    cy={drawing.current[0].y}
                    r={strokeWidth / 2}
                  />
                ) : drawing.current.length > 1 ? (
                  <path
                    d={svgPathFromPoints(drawing.current)}
                    className="writing-ink is-live"
                    strokeWidth={strokeWidth}
                  />
                ) : null}
                {drawing.wrongStroke ? (
                  <path
                    d={svgPathFromPoints(drawing.wrongStroke)}
                    className={`writing-wrong${reducedMotion ? ' no-motion' : ''}`}
                    strokeWidth={strokeWidth}
                  />
                ) : null}
              </svg>
            )}
            <p className="sr-only">{altText}</p>
          </div>

          {mode !== 'order' && !done ? (
            <p className="writing-feedback" role="status" aria-live="polite">
              {lastMessage}
            </p>
          ) : null}
          {mode !== 'order' && drawing.hintVisible && !done ? (
            <p className="writing-hint-text">
              {messages.writing.hintStroke(Math.min(drawing.attemptIndex + 1, total))}
            </p>
          ) : null}

          {done ? (
            <section className="panel writing-result" role="status">
              <p className="writing-result-title">
                {mode === 'memory'
                  ? messages.writing.memoryResult(drawing.correctCount, total)
                  : messages.writing.charComplete(character)}
              </p>
              <p className="muted">{messages.writing.compareCharacter}</p>
              <span className="writing-compare-char" lang="ja">
                {character}
              </span>
              <div className="writing-actions">
                <button
                  type="button"
                  className="button button-primary"
                  aria-label={messages.writing.drawAgain}
                  onClick={resetDrawing}
                >
                  <RotateCcw size={18} aria-hidden="true" />
                  {messages.writing.drawAgain}
                </button>
                <button
                  type="button"
                  className="button"
                  aria-label={messages.writing.back}
                  onClick={() => navigate(returnTo)}
                >
                  {messages.writing.back}
                </button>
              </div>
            </section>
          ) : null}

          <div className="writing-actions">
            <button
              type="button"
              className="button"
              aria-label={messages.writing.undo}
              disabled={mode === 'order' || drawing.history.length === 0}
              onClick={handleUndo}
            >
              <Undo2 size={18} aria-hidden="true" />
              {messages.writing.undo}
            </button>
            <button
              type="button"
              className="button"
              aria-label={messages.writing.clear}
              onClick={handleClear}
            >
              <Eraser size={18} aria-hidden="true" />
              {messages.writing.clear}
            </button>
            <button
              type="button"
              className="button"
              aria-label={messages.writing.hint}
              onClick={handleHint}
            >
              <Lightbulb size={18} aria-hidden="true" />
              {messages.writing.hint}
            </button>
            <button
              type="button"
              className="button button-ghost"
              aria-label={messages.writing.skip}
              onClick={() => navigate(returnTo)}
            >
              <SkipForward size={18} aria-hidden="true" />
              {messages.writing.skip}
            </button>
          </div>
        </>
      )}
    </section>
  )
}
