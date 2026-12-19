import { useEffect, useRef, useState, type FormEvent } from 'react'
import { usePlanner } from '../planner/usePlanner'
import {
  DEFAULT_FLASHCARD_PREFERENCES,
  loadFlashcardPreferences,
  saveFlashcardPreferences,
  type FlashcardPreferences,
} from '../infrastructure/storage/flashcard-preferences'
import type { UserData } from '../infrastructure/storage/user-data'
import { importUserData, parseUserData, serializeUserData } from '../infrastructure/storage/user-data'
import { todayLocal } from '../domain/dates'
import { messages } from '../i18n'
import { useLanguage } from '../presentation/language/LanguageContext'
import { LANGUAGE_LIST, languageLabel, type LanguageConfig } from '../domain/language/config'
import {
  estimateDictionarySize,
  loadDictionaryInstallStatus,
  removeDictionary,
  startDictionaryInstall,
} from '../infrastructure/storage/dictionary-store'
import { formatDictionarySize, useDictionaryInstall } from '../presentation/hooks/useDictionaryInstall'

type Status =
  | { kind: 'invalid' }
  | { kind: 'error' }
  | { kind: 'saved' }
  | { kind: 'imported' }
  | null

interface PendingImport {
  text: string
  data: UserData
}

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function DictionaryPackageRow({ config }: { config: LanguageConfig }) {
  const download = useDictionaryInstall(false, config.id)
  const [installed, setInstalled] = useState<boolean | null>(null)
  const [estimate, setEstimate] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    loadDictionaryInstallStatus(config.id)
      .then(async (status) => {
        if (!active) return
        setInstalled(status.installed)
        if (!status.installed) {
          const bytes = await estimateDictionarySize(config.id)
          if (active) setEstimate(bytes)
        }
      })
      .catch(() => {
        if (active) setInstalled(false)
      })
    return () => {
      active = false
    }
  }, [config.id, download.phase, download.version, download.completedChunks])

  const install = async () => {
    setBusy(true)
    try {
      await startDictionaryInstall(config.id)
      setInstalled(true)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    try {
      await removeDictionary(config.id)
      setInstalled(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="dictionary-package-row">
      <div>
        <strong>{languageLabel(config)}</strong>
        <span className="muted small">
          {installed
            ? messages.settings.packageInstalled
            : estimate !== null
              ? messages.dictionary.estimatedSize(formatDictionarySize(estimate))
              : messages.settings.packageNotInstalled}
        </span>
      </div>
      {installed ? (
        <button type="button" className="secondary" disabled={busy} onClick={() => void remove()}>
          {messages.settings.packageRemove}
        </button>
      ) : (
        <button type="button" className="primary" disabled={busy} onClick={() => void install()}>
          {messages.settings.packageInstall}
        </button>
      )}
    </div>
  )
}

export function SettingsScreen() {
  const planner = usePlanner()
  const { language, config, preferences, setPreference } = useLanguage()
  const [goalDraft, setGoalDraft] = useState<string | null>(null)
  const [sessionDraft, setSessionDraft] = useState<string | null>(null)
  const [flashcardPrefs, setFlashcardPrefs] = useState<FlashcardPreferences>(
    DEFAULT_FLASHCARD_PREFERENCES,
  )
  const [flashcardsReady, setFlashcardsReady] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<PendingImport | null>(null)
  const [status, setStatus] = useState<Status>(null)
  const [busy, setBusy] = useState(false)
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(
    () => window.matchMedia('(display-mode: standalone)').matches,
  )

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
    }
    const onInstalled = () => {
      setInstalled(true)
      setInstallPrompt(null)
    }

    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  useEffect(() => {
    setFlashcardsReady(false)
    loadFlashcardPreferences(language).then((saved) => {
      setFlashcardPrefs(saved)
      setFlashcardsReady(true)
    })
  }, [language])

  const install = async () => {
    if (!installPrompt) return
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

  const goalValue = goalDraft ?? String(planner.settings.dailyGoal)
  const sessionValue = sessionDraft ?? String(flashcardPrefs.perSession)

  const saveSettings = async (goal: number, weekdays: number[], perSession: number) => {
    try {
      await Promise.all([
        planner.updateSettings({ dailyGoal: goal, studyWeekdays: weekdays }),
        saveFlashcardPreferences({ ...flashcardPrefs, perSession }, language),
      ])
      setStatus({ kind: 'saved' })
    } catch {
      setStatus({ kind: 'error' })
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

  const exportData = async () => {
    setStatus(null)

    try {
      const blob = new Blob([await serializeUserData()], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')

      link.href = url
      link.download = `phollin-dados-${todayLocal()}.json`
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      setStatus({ kind: 'error' })
    }
  }

  const chooseFile = async (file: File | undefined) => {
    setStatus(null)
    setPending(null)
    if (!file) return

    try {
      const text = await file.text()
      const result = parseUserData(text)

      if (!result.ok) {
        setStatus({ kind: 'invalid' })
        return
      }

      setPending({ text, data: result.data })
    } catch {
      setStatus({ kind: 'error' })
    }
  }

  const confirmImport = async () => {
    if (!pending) return

    setBusy(true)

    try {
      const result = await importUserData(pending.text)
      if (!result.ok) {
        setStatus({ kind: 'invalid' })
        return
      }

      setPending(null)
      setStatus({ kind: 'imported' })
      window.setTimeout(() => window.location.reload(), 700)
    } catch {
      setStatus({ kind: 'error' })
    } finally {
      setBusy(false)
    }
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
                setPreference(
                  'translationLanguage',
                  event.target.value === 'en' ? 'en' : 'pt',
                )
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
              setPreference(
                'englishVoice',
                event.target.value === 'en-GB' ? 'en-GB' : 'en-US',
              )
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
      </section>

      <section className="panel settings-panel">
        <div className="panel-heading">
          <div>
            <h2>{messages.settings.dictionaryPackages}</h2>
            <p>{messages.settings.dictionaryPackagesHint}</p>
          </div>
        </div>
        <div className="dictionary-package-list">
          {LANGUAGE_LIST.map((item) => (
            <DictionaryPackageRow key={item.id} config={item} />
          ))}
        </div>
      </section>

      <section className="panel settings-panel">
        <div className="panel-heading">
          <div>
            <h2>{messages.settings.dataTitle}</h2>
            <p>{messages.settings.dataHint}</p>
          </div>
        </div>

        <div className="data-actions">
          <button className="secondary" onClick={() => void exportData()}>
            {messages.settings.export}
          </button>
          <button className="secondary" onClick={() => fileRef.current?.click()}>
            {messages.settings.import}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              void chooseFile(file)
            }}
          />
        </div>

        {pending ? (
          <div className="confirm-box">
            <p>{messages.settings.confirm}</p>
            <p className="muted small">
              {messages.settings.confirmCount(
                pending.data.progress.length,
                pending.data.customWords.length,
              )}
            </p>
            <p className="muted small">{messages.settings.confirmWarning}</p>
            <div className="confirm-actions">
              <button className="primary" onClick={() => void confirmImport()} disabled={busy}>
                {messages.settings.replace}
              </button>
              <button
                className="secondary"
                onClick={() => setPending(null)}
                disabled={busy}
              >
                {messages.settings.cancel}
              </button>
            </div>
          </div>
        ) : null}

        {status ? (
          <p
            className={`vocab-status${status.kind === 'error' || status.kind === 'invalid' ? ' status-error' : ''}`}
            role="status"
          >
            {status.kind === 'imported'
              ? messages.settings.imported
              : status.kind === 'saved'
                ? messages.settings.saved
                : status.kind === 'invalid'
                  ? messages.settings.invalid
                  : messages.settings.failed}
          </p>
        ) : null}
      </section>

      <section className="panel settings-panel">
        <div className="panel-heading">
          <div>
            <h2>{messages.settings.aboutTitle}</h2>
            <p>{messages.settings.aboutHint}</p>
          </div>
        </div>

        {installed ? (
          <p className="vocab-status">{messages.settings.installed}</p>
        ) : (
          <div className="data-actions">
            {installPrompt ? (
              <button className="secondary" onClick={() => void install()}>
                {messages.settings.install}
              </button>
            ) : null}
            <span className="muted small">{messages.settings.installHint}</span>
          </div>
        )}
      </section>
    </section>
  )
}
