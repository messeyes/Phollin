import { describe, expect, it } from 'vitest'
import type { AppPorts } from '../ports'
import { createWritingUseCases } from './writing'
import { recordWritingCharacter } from '../../domain/japanese/writing-progress'

describe('casos de uso de escrita', () => {
  it('carrega tracos e salva progresso sem alterar o agendamento', async () => {
    const settings = new Map<string, unknown>()
    let reviewCalls = 0
    const strokeData = { character: 'あ', viewBox: 109, strokes: ['M0,0L1,1'] }
    const ports = {
      strokes: { load: async (character: string) => (character === 'あ' ? strokeData : null) },
      language: {
        getSetting: async (key: string) => settings.get(key),
        setSetting: async (key: string, value: unknown) => {
          settings.set(key, value)
        },
      },
      progress: {
        save: async () => {
          reviewCalls += 1
        },
      },
      reviewLog: {
        log: async () => {
          reviewCalls += 1
        },
      },
    } as unknown as AppPorts

    const writing = createWritingUseCases(ports)
    expect(await writing.loadProgress()).toEqual(writing.empty())
    expect(await writing.loadStroke('あ')).toEqual(strokeData)
    expect(await writing.loadStroke('きゃ')).toBeNull()

    const state = recordWritingCharacter(writing.empty(), 'あ', '2026-12-26')
    await writing.saveProgress(state)
    expect(settings.has('phollin:ja:writing')).toBe(true)
    expect(await writing.loadProgress()).toEqual(state)
    expect(reviewCalls).toBe(0)
  })
})
