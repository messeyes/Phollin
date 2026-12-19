import { useCallback, useEffect, useState } from 'react'
import { useServices } from '../../app/ServicesContext'
import { useLanguage } from '../language/LanguageContext'
import type { LanguageCode } from '../../domain/language/config'

export interface LanguageVoice {
  language: LanguageCode
  supported: boolean
  checked: boolean
  available: boolean
  speak: (text: string) => void
}

export function useLanguageVoice(language?: LanguageCode): LanguageVoice {
  const { speech } = useServices()
  const context = useLanguage()
  const resolvedLanguage = language ?? context.language
  const supported = speech.isSupported()
  const [checked, setChecked] = useState(!supported)
  const [available, setAvailable] = useState(false)
  const englishVoice = context.preferences.englishVoice
  const rate = context.preferences.voiceSpeed

  useEffect(() => {
    if (!supported) return

    const update = () => {
      setAvailable(speech.hasVoice(resolvedLanguage, englishVoice))
      setChecked(true)
    }

    update()
    return speech.onVoicesChanged(update)
  }, [supported, resolvedLanguage, englishVoice, speech])

  const speak = useCallback(
    (text: string) => {
      if (!supported) return

      const hasVoice = speech.hasVoice(resolvedLanguage, englishVoice)
      setAvailable(hasVoice)
      setChecked(true)
      if (!hasVoice) return
      speech.speak(text, resolvedLanguage, englishVoice, rate)
    },
    [supported, resolvedLanguage, englishVoice, rate, speech],
  )

  return { language: resolvedLanguage, supported, checked, available, speak }
}
