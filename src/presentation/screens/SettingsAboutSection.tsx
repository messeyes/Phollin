import { useEffect, useState } from 'react'
import { messages } from '../i18n'

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function SettingsAboutSection() {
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

  return (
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
  )
}
