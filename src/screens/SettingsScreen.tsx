import { useEffect, useRef, useState, type FormEvent } from 'react'
import { usePlanner } from '../planner/usePlanner'
import type { UserData } from '../data/user-data'
import { importUserData, parseUserData, serializeUserData } from '../data/user-data'
import { todayLocal } from '../domain/dates'
import { messages } from '../i18n'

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

export function SettingsScreen() {
  const planner = usePlanner()
  const [goalDraft, setGoalDraft] = useState<string | null>(null)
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

  const install = async () => {
    if (!installPrompt) return
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

  const goalValue = goalDraft ?? String(planner.settings.dailyGoal)

  const saveSettings = async (goal: number, weekdays: number[]) => {
    try {
      await planner.updateSettings({ dailyGoal: goal, studyWeekdays: weekdays })
      setStatus({ kind: 'saved' })
    } catch {
      setStatus({ kind: 'error' })
    }
  }

  const submitGoal = (event: FormEvent) => {
    event.preventDefault()
    const value = Number(goalValue)

    if (!Number.isInteger(value) || value < 1 || value > 200) {
      setGoalDraft(null)
      return
    }

    void saveSettings(value, planner.settings.studyWeekdays)
  }

  const toggleWeekday = (weekday: number) => {
    const selected = planner.settings.studyWeekdays.includes(weekday)
    const next = selected
      ? planner.settings.studyWeekdays.filter((day) => day !== weekday)
      : [...planner.settings.studyWeekdays, weekday].sort((left, right) => left - right)

    if (next.length === 0) return
    void saveSettings(planner.settings.dailyGoal, next)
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

  if (!planner.ready) {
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
                pending.data.decks.length,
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
