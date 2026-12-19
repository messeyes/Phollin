import { Star, Volume2 } from 'lucide-react'
import { PERSONAL_LEVEL, type VocabularyItem } from '../domain/vocabulary'
import { messages } from '../i18n'
import { speechText, targetText } from '../domain/study/session'
import { useLanguageVoice } from '../study/useFrenchVoice'
import { TargetText } from '../study/LanguageText'
import { useLanguage } from '../presentation/language/LanguageContext'

function levelLabel(item: VocabularyItem): string {
  return item.level === PERSONAL_LEVEL ? messages.dictionary.personalLevel : item.level
}

function themeLabel(theme: string): string {
  return theme.charAt(0).toUpperCase() + theme.slice(1).replaceAll('-', ' ')
}

interface VocabularyListProps {
  items: readonly VocabularyItem[]
  favorites: ReadonlySet<string>
  onToggleFavorite: (id: string) => void
}

export function VocabularyList({
  items,
  favorites,
  onToggleFavorite,
}: VocabularyListProps) {
  const { config, language } = useLanguage()
  const voice = useLanguageVoice(language)

  return (
    <>
      {voice.checked && !voice.available ? (
        <p className="voice-warning" role="status">
          {messages.study.voiceUnavailable(config.namePt)} {messages.study.voiceUnavailableHint}
        </p>
      ) : null}
      <ul className="vocab-list">
      {items.map((item) => {
        const favorite = favorites.has(item.id)
        const french = targetText(item)

        return (
          <li key={item.id} className="panel vocab-card">
            <div className="vocab-copy">
              <div className="vocab-title-row">
                <h2>
                  <TargetText item={item} />
                </h2>
                {item.ipa ? <span className="vocab-ipa">{item.ipa}</span> : null}
                <span className={`register-pill register-${item.register}`}>
                  {messages.dictionary.registers[item.register]}
                </span>
              </div>
              <p className="vocab-translation">{item.translations.join(' · ')}</p>
              {item.example ? (
                <p className="vocab-example">
                  “{item.example}”
                  {item.exampleTranslation ? <span>{item.exampleTranslation}</span> : null}
                </p>
              ) : null}
              <div className="vocab-meta">
                <span>{levelLabel(item)}</span>
                <span>{themeLabel(item.theme)}</span>
                {item.region ? <span>{item.region}</span> : null}
              </div>
            </div>

            <div className="vocab-actions">
              <button
                type="button"
                className="icon-button"
                onClick={() => voice.speak(speechText(item))}
                disabled={!voice.available}
                aria-label={`${messages.dictionary.listen}: ${french}`}
              >
                <Volume2 size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={`icon-button star-button${favorite ? ' active' : ''}`}
                onClick={() => onToggleFavorite(item.id)}
                aria-label={
                  favorite
                    ? messages.dictionary.favoriteRemove
                    : messages.dictionary.favoriteAdd
                }
                aria-pressed={favorite}
              >
                <Star
                  size={18}
                  fill={favorite ? 'currentColor' : 'none'}
                  aria-hidden="true"
                />
              </button>
            </div>
          </li>
        )
      })}
      </ul>
    </>
  )
}
