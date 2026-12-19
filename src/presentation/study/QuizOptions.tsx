import { Volume2 } from 'lucide-react'
import type { QuizQuestion } from '../../domain/study/session'
import type { TranslationLanguage } from '../../domain/vocabulary'
import { messages } from '../i18n'
import type { LanguageVoice } from './useLanguageVoice'

interface QuizOptionsProps {
  question: QuizQuestion
  targetSide: boolean
  translationLanguage: TranslationLanguage
  selected: number | null
  showFurigana: boolean
  showRomaji: boolean
  voice: LanguageVoice
  onChoose: (index: number) => void
}

export function QuizOptions({
  question,
  targetSide,
  translationLanguage,
  selected,
  showFurigana,
  showRomaji,
  voice,
  onChoose,
}: QuizOptionsProps) {
  return (
    <div className="options">
      {question.options.map((option, optionIndex) => {
        const state =
          selected === null
            ? ''
            : optionIndex === question.correctIndex
              ? ' correct'
              : optionIndex === selected
                ? ' wrong'
                : ''
        const meta = question.optionMeta[option]
        const showReading = !targetSide && meta?.reading && meta.reading !== option
        const showRomajiOption = !targetSide && showRomaji && meta?.romanization

        return (
          <div className="option-row" key={option}>
            <button
              className={`option${state}`}
              onClick={() => onChoose(optionIndex)}
              disabled={selected !== null}
              lang={targetSide ? translationLanguage : question.item.language}
            >
              <span>{option}</span>
              {showReading && showFurigana ? (
                <span className="option-reading">{meta.reading}</span>
              ) : null}
              {showRomajiOption ? (
                <span className="option-romanization">{meta.romanization}</span>
              ) : null}
            </button>
            {!targetSide ? (
              <button
                type="button"
                className="option-speak"
                disabled={!voice.available}
                aria-label={`${messages.study.speakShort}: ${option}`}
                onClick={() => voice.speak(meta?.reading ?? option)}
              >
                <Volume2 size={18} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
