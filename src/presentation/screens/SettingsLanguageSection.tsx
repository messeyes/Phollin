import { useLanguage } from '../language/useLanguage'
import { messages } from '../i18n'

export function SettingsLanguageSection() {
  const { config, preferences, setPreference } = useLanguage()

  return (
    <section className="panel settings-panel">
      <div className="panel-heading">
        <div>
          <h2>{messages.settings.languageTitle}</h2>
          <p>{messages.settings.translationHint}</p>
        </div>
      </div>

      {config.translationLanguages.length > 1 ? (
        <label className="goal-label" htmlFor="settings-translation-language">
          {messages.settings.translationLanguage}
          <select
            id="settings-translation-language"
            value={preferences.translationLanguage}
            onChange={(event) =>
              setPreference('translationLanguage', event.target.value === 'en' ? 'en' : 'pt')
            }
          >
            <option value="pt">{messages.study.translationLanguages.pt}</option>
            <option value="en">{messages.study.translationLanguages.en}</option>
          </select>
        </label>
      ) : null}

      <label className="goal-label" htmlFor="settings-voice-speed">
        {messages.settings.voiceSpeed}
        <select
          id="settings-voice-speed"
          value={String(preferences.voiceSpeed)}
          onChange={(event) =>
            setPreference('voiceSpeed', event.target.value === '0.75' ? 0.75 : 1)
          }
        >
          <option value="1">{messages.settings.speedNormal}</option>
          <option value="0.75">{messages.settings.speedSlow}</option>
        </select>
      </label>

      <label className="goal-label" htmlFor="settings-english-voice">
        {messages.settings.englishVoice}
        <select
          id="settings-english-voice"
          value={preferences.englishVoice}
          onChange={(event) =>
            setPreference('englishVoice', event.target.value === 'en-GB' ? 'en-GB' : 'en-US')
          }
        >
          <option value="en-US">{messages.settings.englishUS}</option>
          <option value="en-GB">{messages.settings.englishUK}</option>
        </select>
      </label>

      <label className="weekday">
        <input
          type="checkbox"
          checked={preferences.showRomaji}
          onChange={(event) => setPreference('showRomaji', event.target.checked)}
        />
        {messages.settings.showRomaji}
      </label>
      <label className="weekday">
        <input
          type="checkbox"
          checked={preferences.showFurigana}
          onChange={(event) => setPreference('showFurigana', event.target.checked)}
        />
        {messages.settings.showFurigana}
      </label>
      {config.id === 'ja' ? (
        <label className="weekday">
          <input
            type="checkbox"
            checked={preferences.showGamification}
            onChange={(event) => setPreference('showGamification', event.target.checked)}
          />
          {messages.settings.showGamification}
        </label>
      ) : null}
    </section>
  )
}
