import { useCallback, useEffect, useState } from 'react'
import { findFrenchVoice } from './speech'

export interface FrenchVoice {
  supported: boolean
  checked: boolean
  available: boolean
  speak: (text: string) => void
}

export function useFrenchVoice(): FrenchVoice {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window
  const [checked, setChecked] = useState(!supported)
  const [available, setAvailable] = useState(false)

  useEffect(() => {
    if (!supported) return

    const update = () => {
      setAvailable(findFrenchVoice(window.speechSynthesis.getVoices()) !== null)
      setChecked(true)
    }

    update()
    window.speechSynthesis.addEventListener('voiceschanged', update)

    return () => window.speechSynthesis.removeEventListener('voiceschanged', update)
  }, [supported])

  const speak = useCallback(
    (text: string) => {
      if (!supported) return

      const voice = findFrenchVoice(window.speechSynthesis.getVoices())
      setAvailable(voice !== null)
      setChecked(true)
      if (!voice) return

      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.voice = voice
      utterance.lang = 'fr-FR'
      window.speechSynthesis.speak(utterance)
    },
    [supported],
  )

  return { supported, checked, available, speak }
}
