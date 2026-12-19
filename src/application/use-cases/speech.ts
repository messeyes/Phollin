import type { LanguageCode } from '../../domain/language/config'
import { LANGUAGES } from '../../domain/language/config'
import type { AppPorts } from '../ports'

export type VoiceSpeed = 0.75 | 1
export type EnglishVoice = 'en-US' | 'en-GB'

export function createSpeechUseCases(ports: AppPorts) {
  function voiceTag(language: LanguageCode, englishVoice: EnglishVoice): string {
    return language === 'en' ? englishVoice : LANGUAGES[language].bcp47
  }

  return {
    isSupported: () => ports.speech.isSupported(),
    hasVoice: (language: LanguageCode, englishVoice: EnglishVoice) =>
      ports.speech.hasVoice(voiceTag(language, englishVoice)),
    speak: (
      text: string,
      language: LanguageCode,
      englishVoice: EnglishVoice,
      rate: VoiceSpeed,
    ) => ports.speech.speak(text, voiceTag(language, englishVoice), rate),
    onVoicesChanged: (listener: () => void) => ports.speech.onVoicesChanged(listener),
  }
}
