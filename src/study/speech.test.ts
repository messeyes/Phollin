import { describe, expect, it } from 'vitest'
import { findFrenchVoice } from './speech'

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
