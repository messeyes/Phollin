import type {
  Point,
  StrokeAttemptIssue,
  StrokeAttemptResult,
} from '../../domain/japanese/strokes'

export interface PointerEventLike {
  pointerId: number
  pointerType?: string
  isPrimary?: boolean
  clientX: number
  clientY: number
}

export interface DrawingViewport {
  left: number
  top: number
  width: number
  height: number
  viewBox: number
}

export interface DrawingState {
  accepted: Point[][]
  current: Point[]
  pointerId: number | null
  attemptIndex: number
  correctCount: number
  errorCount: number
  hintVisible: boolean
  lastIssue: StrokeAttemptIssue | null
  wrongStroke: Point[] | null
  history: boolean[]
}

export const MIN_POINT_DISTANCE = 0.8
export const HINT_AFTER_ERRORS = 2

export function initialDrawingState(): DrawingState {
  return {
    accepted: [],
    current: [],
    pointerId: null,
    attemptIndex: 0,
    correctCount: 0,
    errorCount: 0,
    hintVisible: false,
    lastIssue: null,
    wrongStroke: null,
    history: [],
  }
}

export function isPalmPointer(event: PointerEventLike): boolean {
  return event.pointerType === 'touch' && event.isPrimary === false
}

export function clientToViewBox(event: PointerEventLike, viewport: DrawingViewport): Point {
  const width = Math.max(viewport.width, 1)
  const height = Math.max(viewport.height, 1)
  const x = ((event.clientX - viewport.left) / width) * viewport.viewBox
  const y = ((event.clientY - viewport.top) / height) * viewport.viewBox
  return {
    x: Math.max(0, Math.min(viewport.viewBox, x)),
    y: Math.max(0, Math.min(viewport.viewBox, y)),
  }
}

export function beginPointer(
  state: DrawingState,
  event: PointerEventLike,
  viewport: DrawingViewport,
): DrawingState {
  if (state.pointerId !== null || isPalmPointer(event)) return state
  return {
    ...state,
    pointerId: event.pointerId,
    current: [clientToViewBox(event, viewport)],
    wrongStroke: null,
    lastIssue: null,
  }
}

export function movePointer(
  state: DrawingState,
  event: PointerEventLike,
  viewport: DrawingViewport,
): DrawingState {
  if (state.pointerId !== event.pointerId) return state
  const point = clientToViewBox(event, viewport)
  const last = state.current[state.current.length - 1]
  if (
    last &&
    Math.hypot(point.x - last.x, point.y - last.y) < MIN_POINT_DISTANCE
  ) {
    return state
  }
  return { ...state, current: [...state.current, point] }
}

export function finishPointer(
  state: DrawingState,
  event: PointerEventLike,
  viewport: DrawingViewport,
): { state: DrawingState; stroke: Point[] | null } {
  if (state.pointerId !== event.pointerId) return { state, stroke: null }
  const moved = movePointer(state, event, viewport)
  const stroke = moved.current
  const cleared: DrawingState = { ...moved, pointerId: null, current: [] }
  if (stroke.length < 2) return { state: cleared, stroke: null }
  return { state: cleared, stroke }
}

export function cancelPointer(state: DrawingState, pointerId?: number): DrawingState {
  if (pointerId !== undefined && state.pointerId !== pointerId) return state
  return { ...state, pointerId: null, current: [] }
}

export function applyStrokeResult(
  state: DrawingState,
  stroke: Point[],
  result: Pick<StrokeAttemptResult, 'ok' | 'issue'>,
  mode: 'trace' | 'memory',
): DrawingState {
  if (result.ok) {
    return {
      ...state,
      accepted: [...state.accepted, stroke],
      attemptIndex: state.attemptIndex + 1,
      correctCount: state.correctCount + 1,
      errorCount: 0,
      hintVisible: false,
      lastIssue: 'correct',
      wrongStroke: null,
      history: [...state.history, true],
    }
  }
  const nextErrors = state.errorCount + 1
  const base: DrawingState = {
    ...state,
    errorCount: nextErrors,
    hintVisible: nextErrors >= HINT_AFTER_ERRORS,
    lastIssue: result.issue,
    wrongStroke: stroke,
  }
  if (mode === 'memory') {
    return {
      ...base,
      hintVisible: false,
      attemptIndex: state.attemptIndex + 1,
      history: [...state.history, false],
    }
  }
  return { ...base, history: state.history }
}

export function undoDrawing(state: DrawingState): DrawingState {
  if (state.history.length === 0) {
    return { ...state, wrongStroke: null, lastIssue: null }
  }
  const lastCorrect = state.history[state.history.length - 1]
  return {
    ...state,
    history: state.history.slice(0, -1),
    accepted: lastCorrect ? state.accepted.slice(0, -1) : state.accepted,
    attemptIndex: Math.max(0, state.attemptIndex - 1),
    correctCount: lastCorrect ? Math.max(0, state.correctCount - 1) : state.correctCount,
    errorCount: 0,
    hintVisible: false,
    lastIssue: null,
    wrongStroke: null,
    current: [],
    pointerId: null,
  }
}

export function clearDrawing(): DrawingState {
  return initialDrawingState()
}

export function showHint(state: DrawingState): DrawingState {
  return { ...state, hintVisible: true }
}

export function dismissWrong(state: DrawingState): DrawingState {
  return { ...state, wrongStroke: null }
}

export function svgPathFromPoints(points: readonly Point[]): string {
  if (points.length === 0) return ''
  const first = points[0]
  if (points.length === 1) return `M ${first.x} ${first.y}`
  let path = `M ${first.x} ${first.y}`
  for (let index = 1; index < points.length - 1; index += 1) {
    const current = points[index]
    const next = points[index + 1]
    const midX = (current.x + next.x) / 2
    const midY = (current.y + next.y) / 2
    path += ` Q ${current.x} ${current.y} ${midX} ${midY}`
  }
  const last = points[points.length - 1]
  path += ` L ${last.x} ${last.y}`
  return path
}
