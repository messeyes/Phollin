import { useRef, useState, type ChangeEvent } from 'react'
import { useServices } from '../../app/ServicesContext'
import { todayLocal } from '../../domain/dates'
import type { UserData } from '../../domain/user-data'
import { messages } from '../i18n'

type Status =
  | { kind: 'invalid' }
  | { kind: 'error' }
  | { kind: 'imported' }
  | { kind: 'saved' }
  | null

interface PendingImport {
  text: string
  data: UserData
}

export function SettingsDataSection() {
  const services = useServices()
  const fileRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<PendingImport | null>(null)
  const [status, setStatus] = useState<Status>(null)
  const [busy, setBusy] = useState(false)

  const exportData = async () => {
    setStatus(null)
    try {
      const blob = new Blob([await services.userData.serialize()], {
        type: 'application/json',
      })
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
      const result = services.userData.parse(text)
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
      const result = await services.userData.importData(pending.text)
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

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    void chooseFile(file)
  }

  return (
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
          onChange={onFileChange}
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
            <button className="secondary" onClick={() => setPending(null)} disabled={busy}>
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
  )
}
