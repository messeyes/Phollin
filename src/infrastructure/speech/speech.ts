import { LANGUAGES } from '../../domain/language/config'

export function findVoice<T extends { lang: string }>(
  voices: readonly T[],
  bcp47: string,
): T | null {
  const target = bcp47.toLocaleLowerCase('en')
  const primary = target.split('-')[0]
  const matching = voices.filter((voice) => {
    const lang = voice.lang.toLocaleLowerCase('en')
    return lang === target || lang.startsWith(`${primary}-`) || lang === primary
  })

  return (
    matching.find((voice) => voice.lang.toLocaleLowerCase('en') === target) ??
    matching.find((voice) => voice.lang.toLocaleLowerCase('en').startsWith(`${primary}-`)) ??
    matching[0] ??
    null
  )
}

export function findFrenchVoice<T extends { lang: string }>(voices: readonly T[]): T | null {
  return findVoice(voices, LANGUAGES.fr.bcp47)
}

interface SpeechSynthesisLike<T> {
  speaking: boolean
  pending: boolean
  cancel: () => void
  speak: (utterance: T) => void
}

export function speakUtterance<T>(
  synth: SpeechSynthesisLike<T>,
  utterance: T,
  schedule: (callback: () => void) => void = (callback) => {
    setTimeout(callback, 100)
  },
): void {
  if (!synth.speaking && !synth.pending) {
    synth.speak(utterance)
    return
  }

  synth.cancel()
  schedule(() => synth.speak(utterance))
}
