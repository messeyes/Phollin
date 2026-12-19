import type { VocabularyItem } from '../domain/vocabulary'
import { useLanguage } from '../presentation/language/LanguageContext'
import { targetText } from '../domain/study/session'

const KANJI = /[\u3400-\u4dbf\u4e00-\u9fff]/

interface TargetTextProps {
  item: VocabularyItem
  className?: string
}

export function TargetText({ item, className = '' }: TargetTextProps) {
  const { preferences } = useLanguage()
  const text = targetText(item)

  if (item.language === 'ja' && item.reading && KANJI.test(item.lemma)) {
    return (
      <span className={`target-text lang-ja ${className}`.trim()} lang="ja">
        {preferences.showFurigana ? (
          <ruby>
            {text}
            <rt>{item.reading}</rt>
          </ruby>
        ) : (
          text
        )}
        {preferences.showRomaji && item.romanization ? (
          <span className="romanization">{item.romanization}</span>
        ) : null}
      </span>
    )
  }

  return (
    <span className={`target-text lang-${item.language} ${className}`.trim()} lang={item.language}>
      {text}
      {item.language === 'ja' && preferences.showRomaji && item.romanization ? (
        <span className="romanization">{item.romanization}</span>
      ) : null}
    </span>
  )
}
