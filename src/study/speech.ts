export function findFrenchVoice<T extends { lang: string }>(voices: readonly T[]): T | null {
  const frenchVoices = voices.filter((voice) => voice.lang.toLowerCase().startsWith('fr'))

  return (
    frenchVoices.find((voice) => voice.lang.toLowerCase() === 'fr-fr') ??
    frenchVoices[0] ??
    null
  )
}
