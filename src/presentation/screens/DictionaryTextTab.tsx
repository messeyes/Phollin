import { useState } from 'react'
import { createCustomWord } from '../../domain/custom-word'
import { analyzeFrenchText, type TextAnalysis } from '../../domain/dictionary/text-analysis'
import { LANGUAGES } from '../../domain/language/config'
import type { VocabularyItem } from '../../domain/vocabulary'
import { messages } from '../i18n'
import { useLanguage } from '../language/LanguageContext'

interface TextTabProps {
  vocabulary: readonly VocabularyItem[]
  onAddWords: (words: readonly VocabularyItem[]) => Promise<void>
}

export function DictionaryTextTab({ vocabulary, onAddWords }: TextTabProps) {
  const { language, config } = useLanguage()
  const [text, setText] = useState('')
  const [analysis, setAnalysis] = useState<TextAnalysis | null>(null)
  const [translations, setTranslations] = useState<Record<string, string>>({})
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  const analyze = () => {
    if (!text.trim()) {
      setError(messages.dictionary.text.empty)
      return
    }

    const result = analyzeFrenchText(text, vocabulary)
    setAnalysis(result)
    setTranslations(Object.fromEntries(result.unknown.map((word) => [word, ''])))
    setConfirming(false)
    setStatus('')
    setError('')
  }

  const filled =
    analysis?.unknown.every((word) => (translations[word] ?? '').trim() !== '') ?? false

  const requestSave = () => {
    if (!analysis || analysis.unknown.length === 0) return
    if (!filled) {
      setError(messages.dictionary.text.missing)
      return
    }

    setError('')
    setConfirming(true)
  }

  const confirmSave = async () => {
    if (!analysis) return

    const words = analysis.unknown.map((word) =>
      createCustomWord(word, translations[word] ?? '', language),
    )
    setSaving(true)

    try {
      await onAddWords(words)
      setStatus(messages.dictionary.text.saved(words.length))
      setAnalysis(null)
      setText('')
      setTranslations({})
      setConfirming(false)
      setError('')
    } catch {
      setError(messages.dictionary.text.failed)
    } finally {
      setSaving(false)
    }
  }

  if (language !== 'fr') {
    return (
      <section className="panel text-panel">
        <p className="empty-note">
          {messages.dictionary.text.onlyFr(LANGUAGES.fr.namePt)}
        </p>
      </section>
    )
  }

  return (
    <section className="panel text-panel">
      <label className="filter-field">
        {messages.dictionary.text.placeholder(config.namePt)}
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={messages.dictionary.text.placeholder(config.namePt)}
        />
      </label>

      <div className="vocab-results">
        <span>{messages.dictionary.text.unknownHint}</span>
        <button className="primary" onClick={analyze}>
          {messages.dictionary.text.analyze}
        </button>
      </div>

      {status ? <p className="vocab-status">{status}</p> : null}
      {error ? (
        <p className="status-error" role="alert">
          {error}
        </p>
      ) : null}

      {analysis ? (
        <>
          <p className="vocab-results">
            <span>
              {messages.dictionary.text.known(analysis.known.length)} ·{' '}
              {messages.dictionary.text.ignored(analysis.ignoredCount)}
            </span>
          </p>

          {analysis.unknown.length === 0 ? (
            <p className="empty-note">{messages.dictionary.text.nothingNew}</p>
          ) : (
            <>
              <h2>{messages.dictionary.text.unknownTitle}</h2>

              <ul className="unknown-list">
                {analysis.unknown.map((word) => (
                  <li key={word} className="unknown-row">
                    <span>{word}</span>
                    <input
                      value={translations[word] ?? ''}
                      onChange={(event) =>
                        setTranslations({ ...translations, [word]: event.target.value })
                      }
                      placeholder={messages.dictionary.text.translation}
                      aria-label={`${messages.dictionary.text.translation}: ${word}`}
                    />
                  </li>
                ))}
              </ul>

              {confirming ? (
                <div className="confirm-box">
                  <p>{messages.dictionary.text.confirm(analysis.unknown.length)}</p>
                  <p className="muted small">{messages.dictionary.text.confirmHint}</p>
                  <div className="confirm-actions">
                    <button className="primary" onClick={confirmSave} disabled={saving}>
                      {messages.dictionary.text.confirmButton}
                    </button>
                    <button
                      className="secondary"
                      onClick={() => setConfirming(false)}
                      disabled={saving}
                    >
                      {messages.dictionary.text.cancel}
                    </button>
                  </div>
                </div>
              ) : (
                <button className="primary" onClick={requestSave}>
                  {messages.dictionary.text.save(analysis.unknown.length)}
                </button>
              )}
            </>
          )}
        </>
      ) : null}
    </section>
  )
}

