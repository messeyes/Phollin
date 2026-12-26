export const STROKE_VIEWBOX = 109

export interface Point {
  x: number
  y: number
}

export interface StrokeData {
  character: string
  viewBox: number
  strokes: string[]
}

export interface StrokeThresholds {
  minLengthRatio: number
  maxLengthRatio: number
  startDistance: number
  endDistance: number
  shapeDistance: number
  directionCosine: number
  resampleCount: number
  curveSamples: number
}

export const STROKE_THRESHOLDS: StrokeThresholds = {
  minLengthRatio: 0.55,
  maxLengthRatio: 1.8,
  startDistance: 24,
  endDistance: 24,
  shapeDistance: 22,
  directionCosine: 0.3,
  resampleCount: 24,
  curveSamples: 12,
}

export type StrokeIssue = 'correct' | 'too-short' | 'inverted' | 'wrong-shape'
export type StrokeAttemptIssue = StrokeIssue | 'wrong-order'

export interface StrokeMetrics {
  drawnLength: number
  referenceLength: number
  lengthRatio: number
  startDistance: number
  endDistance: number
  shapeDistance: number
  directionCosine: number
}

export interface StrokeEvaluation {
  ok: boolean
  issue: StrokeIssue
  metrics: StrokeMetrics
}

export interface StrokeAttemptResult {
  ok: boolean
  issue: StrokeAttemptIssue
  expectedIndex: number
  matchedIndex?: number
  metrics: StrokeMetrics
}

export function parseStrokeData(value: unknown): StrokeData | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Partial<Record<keyof StrokeData, unknown>>
  if (typeof raw.character !== 'string' || raw.character.length === 0) return null
  if (typeof raw.viewBox !== 'number' || !Number.isFinite(raw.viewBox) || raw.viewBox <= 0) {
    return null
  }
  if (!Array.isArray(raw.strokes) || raw.strokes.length === 0) return null
  if (!raw.strokes.every((stroke) => typeof stroke === 'string' && stroke.trim().length > 0)) {
    return null
  }
  return {
    character: raw.character,
    viewBox: raw.viewBox,
    strokes: raw.strokes as string[],
  }
}

export function strokeCount(data: StrokeData): number {
  return data.strokes.length
}

const TOKEN_PATTERN = /[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g
const NUMBER_PATTERN = /^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/

function cubicPoint(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const mt = 1 - t
  const a = mt * mt * mt
  const b = 3 * mt * mt * t
  const c = 3 * mt * t * t
  const d = t * t * t
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  }
}

function quadraticPoint(p0: Point, p1: Point, p2: Point, t: number): Point {
  const mt = 1 - t
  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
  }
}

export function sampleSvgPath(
  d: string,
  samples: number = STROKE_THRESHOLDS.curveSamples,
): Point[] {
  const tokens = d.match(TOKEN_PATTERN) ?? []
  if (tokens.length === 0) return []
  const points: Point[] = []
  let cursor = 0
  let command = ''
  let current: Point = { x: 0, y: 0 }
  let subpathStart: Point = { x: 0, y: 0 }
  let lastCubicControl: Point | null = null
  let lastQuadControl: Point | null = null
  let previousCommand = ''

  const hasNumber = () => cursor < tokens.length && NUMBER_PATTERN.test(tokens[cursor])
  const number = () => Number(tokens[cursor++])
  const pushPoint = (point: Point) => {
    points.push(point)
    current = point
  }
  const curveSteps = Math.max(2, Math.floor(samples))

  while (cursor < tokens.length) {
    if (!NUMBER_PATTERN.test(tokens[cursor])) {
      command = tokens[cursor]
      cursor += 1
    }
    if (!command) break
    const upper = command.toUpperCase()
    const relative = command !== upper

    if (upper === 'M') {
      let first = true
      while (hasNumber()) {
        const x = number()
        const y = number()
        const point = {
          x: relative ? current.x + x : x,
          y: relative ? current.y + y : y,
        }
        if (first) {
          pushPoint(point)
          subpathStart = point
          first = false
        } else {
          pushPoint(point)
        }
      }
      previousCommand = 'M'
      lastCubicControl = null
      lastQuadControl = null
      command = relative ? 'l' : 'L'
    } else if (upper === 'L') {
      while (hasNumber()) {
        const x = number()
        const y = number()
        pushPoint({
          x: relative ? current.x + x : x,
          y: relative ? current.y + y : y,
        })
      }
      previousCommand = 'L'
      lastCubicControl = null
      lastQuadControl = null
    } else if (upper === 'H') {
      while (hasNumber()) {
        const x = number()
        pushPoint({ x: relative ? current.x + x : x, y: current.y })
      }
      previousCommand = 'H'
      lastCubicControl = null
      lastQuadControl = null
    } else if (upper === 'V') {
      while (hasNumber()) {
        const y = number()
        pushPoint({ x: current.x, y: relative ? current.y + y : y })
      }
      previousCommand = 'V'
      lastCubicControl = null
      lastQuadControl = null
    } else if (upper === 'C') {
      while (cursor + 5 < tokens.length && hasNumber()) {
        const x1 = number()
        const y1 = number()
        const x2 = number()
        const y2 = number()
        const x = number()
        const y = number()
        const base = current
        const p1 = { x: relative ? base.x + x1 : x1, y: relative ? base.y + y1 : y1 }
        const p2 = { x: relative ? base.x + x2 : x2, y: relative ? base.y + y2 : y2 }
        const end = { x: relative ? base.x + x : x, y: relative ? base.y + y : y }
        for (let step = 1; step <= curveSteps; step += 1) {
          points.push(cubicPoint(base, p1, p2, end, step / curveSteps))
        }
        current = end
        lastCubicControl = p2
        lastQuadControl = null
        previousCommand = 'C'
      }
    } else if (upper === 'S') {
      while (cursor + 3 < tokens.length && hasNumber()) {
        const x2 = number()
        const y2 = number()
        const x = number()
        const y = number()
        const base = current
        const p1 =
          previousCommand === 'C' || previousCommand === 'S'
            ? {
                x: 2 * base.x - (lastCubicControl?.x ?? base.x),
                y: 2 * base.y - (lastCubicControl?.y ?? base.y),
              }
            : base
        const p2 = { x: relative ? base.x + x2 : x2, y: relative ? base.y + y2 : y2 }
        const end = { x: relative ? base.x + x : x, y: relative ? base.y + y : y }
        for (let step = 1; step <= curveSteps; step += 1) {
          points.push(cubicPoint(base, p1, p2, end, step / curveSteps))
        }
        current = end
        lastCubicControl = p2
        lastQuadControl = null
        previousCommand = 'S'
      }
    } else if (upper === 'Q') {
      while (cursor + 3 < tokens.length && hasNumber()) {
        const x1 = number()
        const y1 = number()
        const x = number()
        const y = number()
        const base = current
        const p1 = { x: relative ? base.x + x1 : x1, y: relative ? base.y + y1 : y1 }
        const end = { x: relative ? base.x + x : x, y: relative ? base.y + y : y }
        for (let step = 1; step <= curveSteps; step += 1) {
          points.push(quadraticPoint(base, p1, end, step / curveSteps))
        }
        current = end
        lastQuadControl = p1
        lastCubicControl = null
        previousCommand = 'Q'
      }
    } else if (upper === 'T') {
      while (hasNumber()) {
        const x = number()
        const y = number()
        const base = current
        const p1: Point =
          previousCommand === 'Q' || previousCommand === 'T'
            ? {
                x: 2 * base.x - (lastQuadControl?.x ?? base.x),
                y: 2 * base.y - (lastQuadControl?.y ?? base.y),
              }
            : base
        const end = { x: relative ? base.x + x : x, y: relative ? base.y + y : y }
        for (let step = 1; step <= curveSteps; step += 1) {
          points.push(quadraticPoint(base, p1, end, step / curveSteps))
        }
        current = end
        lastQuadControl = p1
        lastCubicControl = null
        previousCommand = 'T'
      }
    } else if (upper === 'Z') {
      pushPoint(subpathStart)
      previousCommand = 'Z'
      lastCubicControl = null
      lastQuadControl = null
    } else {
      break
    }
  }

  return points
}

export function sampleStrokePoints(
  data: StrokeData,
  samples: number = STROKE_THRESHOLDS.curveSamples,
): Point[][] {
  return data.strokes.map((stroke) => sampleSvgPath(stroke, samples))
}

export function polylineLength(points: readonly Point[]): number {
  let total = 0
  for (let index = 1; index < points.length; index += 1) {
    total += distance(points[index - 1], points[index])
  }
  return total
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

export function resample(points: readonly Point[], count: number): Point[] {
  if (points.length === 0) return []
  if (points.length === 1) return Array.from({ length: count }, () => points[0])
  const totalLength = polylineLength(points)
  if (totalLength === 0) return Array.from({ length: count }, () => points[0])
  const result: Point[] = [points[0]]
  const step = totalLength / (count - 1)
  let segmentIndex = 0
  let accumulated = 0
  let segmentLength = distance(points[0], points[1])

  for (let targetIndex = 1; targetIndex < count - 1; targetIndex += 1) {
    const target = step * targetIndex
    while (
      segmentIndex < points.length - 2 &&
      accumulated + segmentLength < target
    ) {
      accumulated += segmentLength
      segmentIndex += 1
      segmentLength = distance(points[segmentIndex], points[segmentIndex + 1])
    }
    const ratio = segmentLength === 0 ? 0 : (target - accumulated) / segmentLength
    const start = points[segmentIndex]
    const end = points[segmentIndex + 1]
    result.push({
      x: start.x + (end.x - start.x) * ratio,
      y: start.y + (end.y - start.y) * ratio,
    })
  }
  result.push(points[points.length - 1])
  return result
}

function averageDistance(
  first: readonly Point[],
  second: readonly Point[],
  count: number,
): number {
  const a = resample(first, count)
  const b = resample(second, count)
  if (a.length === 0 || b.length === 0) return Number.POSITIVE_INFINITY
  let sum = 0
  for (let index = 0; index < count; index += 1) {
    sum += distance(a[index], b[index])
  }
  return sum / count
}

function directionCosine(drawn: readonly Point[], reference: readonly Point[]): number {
  const start = drawn[0]
  const end = drawn[drawn.length - 1]
  const refStart = reference[0]
  const refEnd = reference[reference.length - 1]
  const drawnVector = { x: end.x - start.x, y: end.y - start.y }
  const refVector = { x: refEnd.x - refStart.x, y: refEnd.y - refStart.y }
  const drawnLength = Math.hypot(drawnVector.x, drawnVector.y)
  const refLength = Math.hypot(refVector.x, refVector.y)
  if (drawnLength === 0 || refLength === 0) return 0
  return (
    (drawnVector.x * refVector.x + drawnVector.y * refVector.y) /
    (drawnLength * refLength)
  )
}

export function evaluateStroke(
  drawn: readonly Point[],
  reference: readonly Point[],
  thresholds: StrokeThresholds = STROKE_THRESHOLDS,
): StrokeEvaluation {
  const emptyMetrics: StrokeMetrics = {
    drawnLength: 0,
    referenceLength: 0,
    lengthRatio: 0,
    startDistance: Number.POSITIVE_INFINITY,
    endDistance: Number.POSITIVE_INFINITY,
    shapeDistance: Number.POSITIVE_INFINITY,
    directionCosine: 0,
  }
  if (drawn.length < 2 || reference.length < 2) {
    return { ok: false, issue: 'too-short', metrics: emptyMetrics }
  }

  const drawnLength = polylineLength(drawn)
  const referenceLength = polylineLength(reference)
  const lengthRatio = referenceLength === 0 ? 0 : drawnLength / referenceLength
  const startDistance = distance(drawn[0], reference[0])
  const endDistance = distance(drawn[drawn.length - 1], reference[reference.length - 1])
  const reverseStartDistance = distance(
    drawn[drawn.length - 1],
    reference[0],
  )
  const reverseEndDistance = distance(drawn[0], reference[reference.length - 1])
  const forwardShape = averageDistance(drawn, reference, thresholds.resampleCount)
  const reverseShape = averageDistance(
    [...drawn].reverse(),
    reference,
    thresholds.resampleCount,
  )
  const cosine = directionCosine(drawn, reference)
  const metrics: StrokeMetrics = {
    drawnLength,
    referenceLength,
    lengthRatio,
    startDistance,
    endDistance,
    shapeDistance: forwardShape,
    directionCosine: cosine,
  }

  if (
    lengthRatio < thresholds.minLengthRatio ||
    drawnLength < referenceLength * thresholds.minLengthRatio
  ) {
    return { ok: false, issue: 'too-short', metrics }
  }

  if (
    reverseStartDistance <= thresholds.startDistance &&
    reverseEndDistance <= thresholds.endDistance &&
    reverseShape <= thresholds.shapeDistance &&
    (startDistance > thresholds.startDistance ||
      endDistance > thresholds.endDistance ||
      forwardShape > thresholds.shapeDistance)
  ) {
    return { ok: false, issue: 'inverted', metrics }
  }

  if (lengthRatio > thresholds.maxLengthRatio) {
    return { ok: false, issue: 'wrong-shape', metrics }
  }

  const ok =
    startDistance <= thresholds.startDistance &&
    endDistance <= thresholds.endDistance &&
    forwardShape <= thresholds.shapeDistance &&
    cosine >= thresholds.directionCosine

  return { ok, issue: ok ? 'correct' : 'wrong-shape', metrics }
}

export function evaluateStrokeAttempt(
  drawn: readonly Point[],
  references: readonly Point[][],
  expectedIndex: number,
  thresholds: StrokeThresholds = STROKE_THRESHOLDS,
): StrokeAttemptResult {
  const expected = references[expectedIndex]
  if (!expected) {
    return {
      ok: false,
      issue: 'wrong-order',
      expectedIndex,
      metrics: {
        drawnLength: polylineLength(drawn),
        referenceLength: 0,
        lengthRatio: 0,
        startDistance: Number.POSITIVE_INFINITY,
        endDistance: Number.POSITIVE_INFINITY,
        shapeDistance: Number.POSITIVE_INFINITY,
        directionCosine: 0,
      },
    }
  }

  const current = evaluateStroke(drawn, expected, thresholds)
  if (current.ok) {
    return { ok: true, issue: 'correct', expectedIndex, matchedIndex: expectedIndex, metrics: current.metrics }
  }

  for (let index = 0; index < references.length; index += 1) {
    if (index === expectedIndex) continue
    const result = evaluateStroke(drawn, references[index], thresholds)
    if (result.ok) {
      return {
        ok: false,
        issue: 'wrong-order',
        expectedIndex,
        matchedIndex: index,
        metrics: current.metrics,
      }
    }
  }

  return { ok: false, issue: current.issue, expectedIndex, metrics: current.metrics }
}
