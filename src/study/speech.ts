export function findFrenchVoice<T extends { lang: string }>(voices: readonly T[]): T | null {
  const frenchVoices = voices.filter((voice) => voice.lang.toLowerCase().startsWith('fr'))

  return (
    frenchVoices.find((voice) => voice.lang.toLowerCase() === 'fr-fr') ??
    frenchVoices[0] ??
    null
  )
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
