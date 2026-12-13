import { describe, expect, it } from 'vitest'
import type { ReviewProgress } from '../domain/review'
import { parseProgressExport, serializeProgress } from './progress-transfer'

const maison: ReviewProgress = {
  id: 'fr:maison:NOUN',
  ease: 2.5,
  interval: 3,
  repetitions: 2,
  nextReview: '2026-12-16',
  introducedOn: '2026-12-01',
}

function exportText(progress: unknown, version = 1): string {
  return JSON.stringify({
    version,
    exportedAt: '2026-12-13T12:00:00.000Z',
    progress,
  })
}

function parseItem(item: Record<string, unknown>) {
  return parseProgressExport(exportText([item]))
}

describe('progresso em JSON', () => {
  it('exporta versão, data e progresso', () => {
    const exported = serializeProgress(
      new Map([[maison.id, maison]]).values(),
      new Date('2026-12-13T12:00:00Z'),
    )
    const data = JSON.parse(exported)

    expect(data.version).toBe(1)
    expect(data.exportedAt).toBe('2026-12-13T12:00:00.000Z')
    expect(data.progress).toEqual([maison])
  })

  it('exporta uma lista vazia', () => {
    const data = JSON.parse(serializeProgress([]))
    expect(data.progress).toEqual([])
  })

  it('faz ida e volta do progresso', () => {
    const result = parseProgressExport(serializeProgress([maison]))

    expect(result).toEqual({ ok: true, progress: [maison] })
  })

  it('aceita datas opcionais ausentes', () => {
    const result = parseProgressExport(
      exportText([{ id: 'fr:ecole:NOUN', ease: 2.5, interval: 0, repetitions: 0 }]),
    )

    expect(result).toEqual({
      ok: true,
      progress: [{ id: 'fr:ecole:NOUN', ease: 2.5, interval: 0, repetitions: 0 }],
    })
  })

  it('recusa JSON inválido', () => {
    expect(parseProgressExport('{')).toEqual({ ok: false })
  })

  it('recusa versão desconhecida', () => {
    expect(parseProgressExport(exportText([maison], 2))).toEqual({ ok: false })
  })

  it('recusa progresso que não é lista', () => {
    expect(parseProgressExport(exportText(maison))).toEqual({ ok: false })
  })

  it('recusa item que não é objeto', () => {
    expect(parseProgressExport(exportText(['fr:maison:NOUN']))).toEqual({ ok: false })
  })

  it('recusa id vazio ou de outro tipo', () => {
    expect(parseItem({ ...maison, id: '' })).toEqual({ ok: false })
    expect(parseItem({ ...maison, id: 1 })).toEqual({ ok: false })
  })

  it('recusa ease abaixo do mínimo', () => {
    expect(parseItem({ ...maison, ease: 1.29 })).toEqual({ ok: false })
  })

  it('recusa ease que não é número', () => {
    expect(parseItem({ ...maison, ease: '2.5' })).toEqual({ ok: false })
  })

  it('recusa intervalo negativo ou fracionado', () => {
    expect(parseItem({ ...maison, interval: -1 })).toEqual({ ok: false })
    expect(parseItem({ ...maison, interval: 1.5 })).toEqual({ ok: false })
  })

  it('recusa repetições negativas ou fracionadas', () => {
    expect(parseItem({ ...maison, repetitions: -1 })).toEqual({ ok: false })
    expect(parseItem({ ...maison, repetitions: 2.5 })).toEqual({ ok: false })
  })

  it('recusa data em formato inválido', () => {
    expect(parseItem({ ...maison, nextReview: '16/12/2026' })).toEqual({ ok: false })
    expect(parseItem({ ...maison, introducedOn: '2026-2-1' })).toEqual({ ok: false })
  })

  it('recusa data inexistente', () => {
    expect(parseItem({ ...maison, nextReview: '2026-02-31' })).toEqual({ ok: false })
  })

  it('recusa ids duplicados', () => {
    expect(parseProgressExport(exportText([maison, maison]))).toEqual({ ok: false })
  })

  it('ignora campos desconhecidos', () => {
    const result = parseItem({ ...maison, extra: true })

    expect(result).toEqual({ ok: true, progress: [maison] })
  })
})
