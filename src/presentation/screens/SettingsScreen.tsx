import { useEffect, useState, type FormEvent } from 'react'
import { usePlanner } from '../planner/usePlanner'
import { useServices } from '../../app/ServicesContext'
import {
  DEFAULT_FLASHCARD_PREFERENCES,
  type FlashcardPreferences,
} from '../../domain/study/preferences'
import { messages } from '../i18n'
import { useLanguage } from '../language/LanguageContext'
import { LANGUAGE_LIST } from '../../domain/language/config'
import { SettingsDictionaryPackage } from './SettingsDictionaryPackage'
import { SettingsLanguageSection } from './SettingsLanguageSection'
import { SettingsAboutSection } from './SettingsAboutSection'
import { SettingsDataSection } from './SettingsDataSection'

export function SettingsScreen() {
  const services = useServices()
  const planner = usePlanner()
  const { language } = useLanguage()
  const [goalDraft, setGoalDraft] = useState<string | null>(null)
  const [sessionDraft, setSessionDraft] = useState<string | null>(null)
  const [flashcardPrefs, setFlashcardPrefs] = useState<FlashcardPreferences>(
    DEFAULT_FLASHCARD_PREFERENCES,
  )
  const [flashcardsReady, setFlashcardsReady] = useState(false)
  useEffect(() => {
    setFlashcardsReady(false)
    services.preferences.loadFlashcardPreferences(language).then((saved) => {
      setFlashcardPrefs(saved)
      setFlashcardsReady(true)
    })
  }, [language, services])

  const goalValue = goalDraft ?? String(planner.settings.dailyGoal)
  const sessionValue = sessionDraft ?? String(flashcardPrefs.perSession)

  const saveSettings = async (goal: number, weekdays: number[], perSession: number) => {
    try {
      await Promise.all([
        planner.updateSettings({ dailyGoal: goal, studyWeekdays: weekdays }),
        services.preferences.saveFlashcardPreferences({ ...flashcardPrefs, perSession }, language),
      ])
    } catch {
      // keep previous preferences when saving fails
    }
  }

  const submitGoal = (event: FormEvent) => {
    event.preventDefault()
    const goal = Number(goalValue)
    const perSession = Number(sessionValue)

    if (
      !Number.isInteger(goal) ||
      goal < 1 ||
      goal > 200 ||
      !Number.isInteger(perSession) ||
      perSession < 1 ||
      perSession > 100
    ) {
      setGoalDraft(null)
      setSessionDraft(null)
      return
    }

    void saveSettings(goal, planner.settings.studyWeekdays, perSession)
  }

  const toggleWeekday = (weekday: number) => {
    const selected = planner.settings.studyWeekdays.includes(weekday)
    const next = selected
      ? planner.settings.studyWeekdays.filter((day) => day !== weekday)
      : [...planner.settings.studyWeekdays, weekday].sort((left, right) => left - right)

    if (next.length === 0) return
    void saveSettings(planner.settings.dailyGoal, next, flashcardPrefs.perSession)
  }

  if (!planner.ready || !flashcardsReady) {
    return (
      <section className="page">
        <header className="page-header">
          <h1>{messages.pages.settings.title}</h1>
          <p>{messages.pages.settings.description}</p>
        </header>
        <p className="panel empty-note">{messages.settings.loading}</p>
      </section>
    )
  }

  return (
    <section className="page">
      <header className="page-header">
        <h1>{messages.pages.settings.title}</h1>
        <p>{messages.pages.settings.description}</p>
      </header>

      <section className="panel settings-panel">
        <div className="panel-heading">
          <div>
            <h2>{messages.settings.rhythmTitle}</h2>
            <p>{messages.settings.goalHint}</p>
          </div>
        </div>

        <form className="goal-form" onSubmit={submitGoal}>
          <label className="goal-label" htmlFor="settings-daily-goal">
            {messages.settings.goal}
          </label>
          <div className="goal-row">
            <input
              id="settings-daily-goal"
              className="goal-input"
              type="number"
              min={1}
              max={200}
              inputMode="numeric"
              value={goalValue}
              onChange={(event) => setGoalDraft(event.target.value)}
            />
            <button className="primary" type="submit">
              {messages.settings.save}
            </button>
          </div>
        </form>

        <form className="goal-form" onSubmit={submitGoal}>
          <label className="goal-label" htmlFor="settings-cards-per-session">
            {messages.settings.cardsPerSession}
          </label>
          <div className="goal-row">
            <input
              id="settings-cards-per-session"
              className="goal-input"
              type="number"
              min={1}
              max={100}
              inputMode="numeric"
              value={sessionValue}
              onChange={(event) => setSessionDraft(event.target.value)}
            />
            <button className="primary" type="submit">
              {messages.settings.save}
            </button>
          </div>
          <p className="muted small">{messages.settings.cardsPerSessionHint}</p>
        </form>

        <div className="weekday-block">
          <span>{messages.settings.studyDays}</span>
          <div className="weekdays">
            {messages.settings.weekdays.map((label, weekday) => (
              <label key={label} className="weekday">
                <input
                  type="checkbox"
                  checked={planner.settings.studyWeekdays.includes(weekday)}
                  onChange={() => toggleWeekday(weekday)}
                />
                {label}
              </label>
            ))}
          </div>
        </div>
      </section>

      <SettingsLanguageSection />

      <section className="panel settings-panel">
        <div className="panel-heading">
          <div>
            <h2>{messages.settings.dictionaryPackages}</h2>
            <p>{messages.settings.dictionaryPackagesHint}</p>
          </div>
        </div>
        <div className="dictionary-package-list">
          {LANGUAGE_LIST.map((item) => (
            <SettingsDictionaryPackage key={item.id} config={item} />
          ))}
        </div>
      </section>

      <SettingsDataSection />

      <SettingsAboutSection />
    </section>
  )
}
