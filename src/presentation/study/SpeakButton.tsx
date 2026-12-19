import { Volume2 } from 'lucide-react'
import { messages } from '../i18n'
import { LANGUAGES } from '../../domain/language/config'
import type { LanguageVoice } from './useLanguageVoice'

interface SpeakButtonProps {
  voice: LanguageVoice
  text: string
  label?: string
  className?: string
  showWarning?: boolean
}

export function SpeakButton({
  voice,
  text,
  label = messages.study.speakShort,
  className = '',
  showWarning = false,
}: SpeakButtonProps) {
  const unavailable = !voice.available
  const languageName = LANGUAGES[voice.language].namePt

  return (
    <span className={`speak-control ${className}`.trim()}>
      <button
        type="button"
        className="speaker"
        disabled={unavailable}
        aria-label={`${label}: ${text}`}
        onClick={() => voice.speak(text)}
      >
        <Volume2 size={18} aria-hidden="true" />
        <span>{label}</span>
      </button>
      {showWarning && voice.checked && unavailable ? (
        <span className="voice-note" role="status">
          <span className="voice-warning">{messages.study.voiceUnavailable(languageName)}</span>
          <span className="voice-hint">{messages.study.voiceUnavailableHint}</span>
        </span>
      ) : null}
    </span>
  )
}
