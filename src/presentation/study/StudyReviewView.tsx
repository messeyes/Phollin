import { messages } from '../i18n'
import type { ReviewRating } from '../../domain/review'
import type { TranslationLanguage, VocabularyItem } from '../../domain/vocabulary'
import { SpeakButton } from './SpeakButton'
import { TargetText } from './LanguageText'
import type { LanguageVoice } from './useLanguageVoice'

interface StudyReviewViewProps {
  item: VocabularyItem
  targetSide: boolean
  translationLanguage: TranslationLanguage
  translation: string
  spoken: string
  voice: LanguageVoice
  revealed: boolean
  isFree: boolean
  onReveal: () => void
  onNext: () => void
  onRate: (rating: ReviewRating) => void
}

export function StudyReviewView({
  item,
  targetSide,
  translationLanguage,
  translation,
  spoken,
  voice,
  revealed,
  isFree,
  onReveal,
  onNext,
  onRate,
}: StudyReviewViewProps) {
  return (
    <>
      {revealed ? (
        <div className="word-row">
          {targetSide ? (
            <p className="answer" lang={translationLanguage}>
              {translation}
            </p>
          ) : (
            <p className="answer">
              <TargetText item={item} />
            </p>
          )}
          <SpeakButton voice={voice} text={spoken} showWarning />
        </div>
      ) : (
        <button className="primary session-action" onClick={onReveal}>
          {messages.study.showAnswer}
        </button>
      )}

      {revealed && isFree ? (
        <button className="primary session-action" onClick={onNext}>
          {messages.study.next}
        </button>
      ) : null}

      {revealed && !isFree ? (
        <div className="ratings">
          <button className="rating rating-again" onClick={() => onRate('again')}>
            {messages.study.again}
          </button>
          <button className="rating rating-hard" onClick={() => onRate('hard')}>
            {messages.study.hard}
          </button>
          <button className="rating rating-good" onClick={() => onRate('good')}>
            {messages.study.good}
          </button>
          <button className="rating rating-easy" onClick={() => onRate('easy')}>
            {messages.study.easy}
          </button>
        </div>
      ) : null}
    </>
  )
}
