import { describe, expect, it } from 'vitest'
import {
  applyStrokeResult,
  beginPointer,
  clearDrawing,
  finishPointer,
  initialDrawingState,
  movePointer,
  svgPathFromPoints,
  undoDrawing,
  type DrawingViewport,
  type PointerEventLike,
} from './drawing'
import { evaluateStrokeAttempt, type Point } from '../../domain/japanese/strokes'

const viewport: DrawingViewport = {
  left: 0,
  top: 0,
  width: 436,
  height: 436,
  viewBox: 109,
}

function pointer(
  clientX: number,
  clientY: number,
  overrides: Partial<PointerEventLike> = {},
): PointerEventLike {
  return {
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
    clientX,
    clientY,
    ...overrides,
  }
}

const horizontal: Point[] = [
  { x: 10, y: 50 },
  { x: 100, y: 50 },
]

describe('area de desenho com eventos de ponteiro simulados', () => {
  it('desenha, desfaz e limpa tracos', () => {
    let state = initialDrawingState()
    state = beginPointer(state, pointer(40, 220), viewport)
    state = movePointer(state, pointer(120, 200), viewport)
    state = movePointer(state, pointer(240, 190), viewport)
    const finished = finishPointer(state, pointer(400, 200), viewport)
    expect(finished.stroke).not.toBeNull()
    expect(finished.stroke!.length).toBeGreaterThanOrEqual(2)
    const result = evaluateStrokeAttempt(finished.stroke!, [horizontal], 0)
    expect(result.ok).toBe(true)

    state = applyStrokeResult(finished.state, finished.stroke!, result, 'trace')
    expect(state.accepted).toHaveLength(1)
    expect(state.attemptIndex).toBe(1)
    expect(state.correctCount).toBe(1)

    state = undoDrawing(state)
    expect(state.accepted).toHaveLength(0)
    expect(state.attemptIndex).toBe(0)

    state = clearDrawing()
    expect(state).toEqual(initialDrawingState())
  })

  it('ignora toque com a palma e ponteiro secundario', () => {
    const state = initialDrawingState()
    expect(beginPointer(state, pointer(10, 10, { isPrimary: false }), viewport)).toBe(state)
    expect(beginPointer(state, pointer(10, 10), viewport).pointerId).toBe(1)
  })

  it('suaviza o caminho com curvas entre pontos', () => {
    const path = svgPathFromPoints([
      { x: 0, y: 0 },
      { x: 10, y: 10 },
      { x: 20, y: 0 },
      { x: 30, y: 10 },
    ])
    expect(path.startsWith('M 0 0')).toBe(true)
    expect(path).toContain(' Q ')
    expect(path.endsWith('L 30 10')).toBe(true)
  })

  it('registra traco errado e limpa ao recomecar', () => {
    let state = initialDrawingState()
    state = beginPointer(state, pointer(40, 400), viewport)
    state = movePointer(state, pointer(200, 100), viewport)
    const finished = finishPointer(state, pointer(300, 50), viewport)
    const result = evaluateStrokeAttempt(finished.stroke!, [horizontal], 0)
    state = applyStrokeResult(finished.state, finished.stroke!, result, 'trace')
    expect(state.lastIssue).not.toBeNull()
    state = beginPointer(state, pointer(100, 100), viewport)
    expect(state.wrongStroke).toBeNull()
    expect(state.pointerId).toBe(1)
  })
})
