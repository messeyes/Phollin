import { useCallback, useEffect, useState } from 'react'
import { useLanguage } from '../languages/LanguageContext'
import { LANGUAGES, type LanguageCode } from '../languages/config'
import { findVoice, speakUtterance } from './speech'

export interface LanguageVoice {
  language: LanguageCode
  supported: boolean
  checked: boolean
  available: boolean
  speak: (text: string) => void
}

export type FrenchVoice = LanguageVoice

export function useLanguageVoice(language?: LanguageCode): LanguageVoice {
  const context = useLanguage()
  const resolvedLanguage = language ?? context.language
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window
  const [checked, setChecked] = useState(!supported)
  const [available, setAvailable] = useState(false)
  const preferredTag =
    resolvedLanguage === 'en'
      ? context.preferences.englishVoice
      : LANGUAGES[resolvedLanguage].bcp47
  const rate = context.preferences.voiceSpeed

  useEffect(() => {
    if (!supported) return

    const update = () => {
      setAvailable(findVoice(window.speechSynthesis.getVoices(), preferredTag) !== null)
      setChecked(true)
    }

    update()
    window.speechSynthesis.addEventListener('voiceschanged', update)

    return () => window.speechSynthesis.removeEventListener('voiceschanged', update)
  }, [supported, preferredTag])

  const speak = useCallback(
    (text: string) => {
      if (!supported) return

      const voice = findVoice(window.speechSynthesis.getVoices(), preferredTag)
      setAvailable(voice !== null)
      setChecked(true)
      if (!voice) return

      const utterance = new SpeechSynthesisUtterance(text)
      utterance.voice = voice
      utterance.lang = preferredTag
      utterance.rate = rate
      speakUtterance(window.speechSynthesis, utterance)
    },
    [supported, preferredTag, rate],
  )

  return { language: resolvedLanguage, supported, checked, available, speak }
}

export function useFrenchVoice(): FrenchVoice {
  return useLanguageVoice('fr')
}
