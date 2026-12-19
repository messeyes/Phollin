import { Check, RotateCw } from 'lucide-react'
import type { LanguageConfig } from '../../domain/language/config'
import { speechText, targetText, translationText } from '../../domain/study/session'
import type { TranslationLanguage, VocabularyItem } from '../../domain/vocabulary'
import { messages } from '../i18n'
import { SpeakButton } from '../study/SpeakButton'
import { TargetText } from '../study/LanguageText'
import type { LanguageVoice } from '../study/useLanguageVoice'

interface FlashcardReviewProps {
  items: readonly VocabularyItem[]
  index: number
  currentItem: VocabularyItem | undefined
  flipped: boolean
  config: LanguageConfig
  translationLanguage: TranslationLanguage
  voice: LanguageVoice
  onFlip: () => void
  onRestart: () => void
  onRate: (rating: 'again' | 'good') => void
}

export function FlashcardReview({
  items,
  index,
  currentItem,
  flipped,
  config,
  translationLanguage,
  voice,
  onFlip,
  onRestart,
  onRate,
}: FlashcardReviewProps) {
  const text = messages.flashcards

  return (
    <section className="panel review-panel" aria-labelledby="review-title">
      <header className="review-head">
        <h2 id="review-title">{text.reviewTitle}</h2>
        {items.length > 0 && index < items.length ? (
          <span className="review-counter">{text.progress(index + 1, items.length)}</span>
        ) : null}
      </header>

      {items.length === 0 ? (
        <div className="review-finished">
          <p className="review-finished-title">{text.emptyLevel}</p>
        </div>
      ) : !currentItem ? (
        <div className="review-finished">
          <Check size={28} aria-hidden="true" />
          <p className="review-finished-title">{text.finished}</p>
          <p className="review-hint">{text.finishedHint}</p>
          <button type="button" className="button button-primary" onClick={onRestart}>
            {text.restart}
          </button>
        </div>
      ) : (
        <>
          <div className="review-progress" aria-hidden="true">
            <span style={{ width: `${(index / items.length) * 100}%` }} />
          </div>

          <button
            type="button"
            className={`flashcard${flipped ? ' is-flipped' : ''}`}
            onClick={onFlip}
            aria-label={flipped ? translationText(currentItem) : targetText(currentItem)}
          >
            <span className="flashcard-language">
              {config.shortLabel} · {config.namePt}
            </span>
            <span className="flashcard-word">
              <TargetText item={currentItem} />
            </span>
            {flipped ? (
              <span
                className="flashcard-back"
                lang={currentItem.translationLanguage ?? translationLanguage}
              >
                <span className="flashcard-translation">
                  {translationText(currentItem)}
                </span>
                {currentItem.ptOrigin === 'automatica' &&
                (currentItem.translationLanguage ?? 'pt') === 'pt' ? (
                  <span className="translation-origin">
                    {messages.dictionary.automaticTranslation}
                  </span>
                ) : null}
                {currentItem.example ? (
                  <>
                    <span className="flashcard-example">{currentItem.example}</span>
                    <span className="flashcard-example-translation">
                      {currentItem.exampleTranslation}
                    </span>
                  </>
                ) : null}
              </span>
            ) : (
              <span className="flashcard-hint">
                <RotateCw size={16} aria-hidden="true" />
                {text.flip}
              </span>
            )}
          </button>

          <div className="flashcard-tools">
            <SpeakButton
              voice={voice}
              text={speechText(currentItem)}
              label={text.audio}
              showWarning
            />
          </div>

          <div className="rating-buttons">
            <button
              type="button"
              className="button rating-again"
              disabled={!flipped}
              onClick={() => onRate('again')}
            >
              <RotateCw size={18} aria-hidden="true" />
              {text.again}
            </button>
            <button
              type="button"
              className="button rating-know"
              disabled={!flipped}
              onClick={() => onRate('good')}
            >
              <Check size={18} aria-hidden="true" />
              {text.know}
            </button>
          </div>
        </>
      )}
    </section>
  )
}
