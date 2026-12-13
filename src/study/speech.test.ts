import { describe, expect, it, vi } from 'vitest'
import { findFrenchVoice, speakUtterance } from './speech'

function voice(lang: string, name = lang) {
  return { lang, name }
}

describe('findFrenchVoice', () => {
  it('encontra uma voz francesa', () => {
    expect(findFrenchVoice([voice('en-US'), voice('fr-FR')])?.lang).toBe('fr-FR')
  })

  it('aceita variações regionais do francês', () => {
    expect(findFrenchVoice([voice('en-US'), voice('fr-CA')])?.lang).toBe('fr-CA')
  })

  it('prefere fr-FR quando disponível', () => {
    expect(findFrenchVoice([voice('fr-CA'), voice('fr-FR'), voice('fr-BE')])?.lang).toBe(
      'fr-FR',
    )
  })

  it('não confunde com outro idioma', () => {
    expect(findFrenchVoice([voice('en-US'), voice('es-ES')])).toBeNull()
  })

  it('retorna nulo sem vozes', () => {
    expect(findFrenchVoice([])).toBeNull()
  })
})

describe('speakUtterance', () => {
  function createSynth(state: { speaking?: boolean; pending?: boolean } = {}) {
    const calls: string[] = []
    const watch = {
      speaking: state.speaking ?? false,
      pending: state.pending ?? false,
      speak: vi.fn((utterance: string) => {
        calls.push(`speak:${utterance}`)
      }),
      cancel: vi.fn(() => {
        calls.push('cancel')
      }),
    }

    return { synth: watch, calls }
  }

  it('fala direto, sem cancelar, quando nada está tocando', () => {
    const { synth, calls } = createSynth()
    const scheduled: Array<() => void> = []

    speakUtterance(synth, 'bonjour', (callback) => scheduled.push(callback))

    expect(calls).toEqual(['speak:bonjour'])
    expect(synth.cancel).not.toHaveBeenCalled()
    expect(scheduled).toHaveLength(0)
  })

  it('cancela e espera quando já existe fala em andamento', () => {
    const { synth, calls } = createSynth({ speaking: true })
    const scheduled: Array<() => void> = []

    speakUtterance(synth, 'bonjour', (callback) => scheduled.push(callback))

    expect(calls).toEqual(['cancel'])
    expect(scheduled).toHaveLength(1)

    scheduled[0]()

    expect(calls).toEqual(['cancel', 'speak:bonjour'])
  })

  it('trata fala pendente como ocupado', () => {
    const { synth, calls } = createSynth({ pending: true })
    const scheduled: Array<() => void> = []

    speakUtterance(synth, 'bonjour', (callback) => scheduled.push(callback))

    expect(calls).toEqual(['cancel'])
    expect(scheduled).toHaveLength(1)
  })
})
