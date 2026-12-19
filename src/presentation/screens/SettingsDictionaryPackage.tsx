import { useEffect, useState } from 'react'
import { useServices } from '../../app/ServicesContext'
import { languageLabel, type LanguageConfig } from '../../domain/language/config'
import { messages } from '../i18n'
import { formatDictionarySize, useDictionaryInstall } from '../hooks/useDictionaryInstall'

export function SettingsDictionaryPackage({ config }: { config: LanguageConfig }) {
  const services = useServices()
  const download = useDictionaryInstall(false, config.id)
  const [installed, setInstalled] = useState<boolean | null>(null)
  const [estimate, setEstimate] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    services.dictionary
      .loadStatus(config.id)
      .then(async (status) => {
        if (!active) return
        setInstalled(status.installed)
        if (!status.installed) {
          const bytes = await services.dictionary.estimateSize(config.id)
          if (active) setEstimate(bytes)
        }
      })
      .catch(() => {
        if (active) setInstalled(false)
      })
    return () => {
      active = false
    }
  }, [config.id, download.phase, download.version, download.completedChunks, services])

  const install = async () => {
    setBusy(true)
    try {
      await services.dictionary.install(config.id)
      setInstalled(true)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    try {
      await services.dictionary.remove(config.id)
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
