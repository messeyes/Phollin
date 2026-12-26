import { describe, expect, it } from 'vitest'
import {
  evaluateStroke,
  evaluateStrokeAttempt,
  parseStrokeData,
  sampleStrokePoints,
  sampleSvgPath,
  strokeCount,
  type Point,
  type StrokeData,
} from './strokes'

function strokeData(strokes: string[]): StrokeData {
  const parsed = parseStrokeData({ character: 'あ', viewBox: 109, strokes })
  if (!parsed) throw new Error('dados invalidos')
  return parsed
}

describe('parser dos dados de tracos', () => {
  it('valida e conta tracos do JSON por caractere', () => {
    const data = strokeData(['M31,33c1,1,3,2,6,2', 'M50,18c1,1,2,3,1,5', 'M20,70L80,80'])
    expect(strokeCount(data)).toBe(3)
    expect(parseStrokeData(null)).toBeNull()
    expect(parseStrokeData({ character: 'あ', viewBox: 109, strokes: [] })).toBeNull()
    expect(parseStrokeData({ character: 'あ', viewBox: 0, strokes: ['M0,0L1,1'] })).toBeNull()
    expect(parseStrokeData({ character: 'あ', viewBox: 109, strokes: ['  '] })).toBeNull()
  })

  it('interpreta comando M, L e curva cubica em pontos', () => {
    const line = sampleSvgPath('M10,50 L90,50')
    expect(line[0]).toEqual({ x: 10, y: 50 })
    expect(line[line.length - 1]).toEqual({ x: 90, y: 50 })
    const curve = sampleSvgPath('M10,50c0,20 40,20 80,0')
    expect(curve.length).toBeGreaterThan(2)
    expect(curve[curve.length - 1].x).toBeCloseTo(90)
    expect(curve[curve.length - 1].y).toBeCloseTo(50)
    const paths = sampleStrokePoints(strokeData(['M10,50L90,50', 'M20,20L20,90']))
    expect(paths).toHaveLength(2)
    expect(paths[1][1]).toEqual({ x: 20, y: 90 })
  })
})

describe('validacao de traco', () => {
  const horizontal: Point[] = [
    { x: 10, y: 50 },
    { x: 100, y: 50 },
  ]
  const vertical: Point[] = [
    { x: 20, y: 20 },
    { x: 20, y: 90 },
  ]

  it('aceita traco correto', () => {
    const result = evaluateStroke(
      [
        { x: 12, y: 52 },
        { x: 55, y: 49 },
        { x: 98, y: 51 },
      ],
      horizontal,
    )
    expect(result.ok).toBe(true)
    expect(result.issue).toBe('correct')
  })

  it('rejeita traco torto como forma errada', () => {
    const result = evaluateStroke(
      [
        { x: 10, y: 50 },
        { x: 55, y: 0 },
        { x: 100, y: 50 },
      ],
      horizontal,
    )
    expect(result.ok).toBe(false)
    expect(result.issue).toBe('wrong-shape')
  })

  it('rejeita traco invertido', () => {
    const result = evaluateStroke(
      [
        { x: 100, y: 50 },
        { x: 55, y: 50 },
        { x: 10, y: 50 },
      ],
      horizontal,
    )
    expect(result.ok).toBe(false)
    expect(result.issue).toBe('inverted')
  })

  it('rejeita traco curto demais', () => {
    const result = evaluateStroke(
      [
        { x: 10, y: 50 },
        { x: 40, y: 50 },
      ],
      horizontal,
    )
    expect(result.ok).toBe(false)
    expect(result.issue).toBe('too-short')
  })

  it('classifica traco correto fora de ordem como ordem errada', () => {
    const result = evaluateStrokeAttempt(vertical, [horizontal, vertical], 0)
    expect(result.ok).toBe(false)
    expect(result.issue).toBe('wrong-order')
    expect(result.matchedIndex).toBe(1)
  })

  it('aceita o traco esperado na ordem', () => {
    const result = evaluateStrokeAttempt(horizontal, [horizontal, vertical], 0)
    expect(result.ok).toBe(true)
    expect(result.issue).toBe('correct')
  })
})
