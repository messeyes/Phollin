import { useRef, useState } from 'react'
import { loadProgress, replaceProgress } from '../data/progress-store'
import { parseProgressExport, serializeProgress } from '../data/progress-transfer'
import { todayLocal } from '../domain/dates'
import type { ReviewProgress } from '../domain/review'
import { messages } from '../i18n'

type Status =
  | { kind: 'invalid' }
  | { kind: 'error' }
  | { kind: 'imported'; count: number }
  | null

export function TodayScreen() {
  const fileRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<ReviewProgress[] | null>(null)
  const [status, setStatus] = useState<Status>(null)

  const exportProgress = async () => {
    setStatus(null)

    try {
      const progress = await loadProgress()
      const blob = new Blob([serializeProgress(progress.values())], {
        type: 'application/json',
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')

      link.href = url
      link.download = `phollin-progresso-${todayLocal()}.json`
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
      const result = parseProgressExport(await file.text())

      if (!result.ok) {
        setStatus({ kind: 'invalid' })
        return
      }

      setPending(result.progress)
    } catch {
      setStatus({ kind: 'error' })
    }
  }

  const confirmImport = async () => {
    if (!pending) return

    try {
      await replaceProgress(pending)
      setStatus({ kind: 'imported', count: pending.length })
      setPending(null)
    } catch {
      setStatus({ kind: 'error' })
    }
  }

  return (
    <section className="today">
      <h1>{messages.today.title}</h1>

      <div className="panel">
        <h2>{messages.today.installTitle}</h2>
        <p>{messages.today.installIos}</p>
        <p className="muted small">{messages.today.installOther}</p>
      </div>

      <div className="panel">
        <h2>{messages.today.dataTitle}</h2>
        <p className="muted small">{messages.today.dataHint}</p>

        <div className="data-actions">
          <button className="secondary" onClick={exportProgress}>
            {messages.today.export}
          </button>
          <button
            className="secondary"
            onClick={() => {
              fileRef.current?.click()
            }}
          >
            {messages.today.import}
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
            <p>{messages.today.confirm(pending.length)}</p>
            <p className="muted small">{messages.today.confirmWarning}</p>
            <div className="confirm-actions">
              <button className="primary" onClick={confirmImport}>
                {messages.today.replace}
              </button>
              <button className="secondary" onClick={() => setPending(null)}>
                {messages.today.cancel}
              </button>
            </div>
          </div>
        ) : null}

        {status ? (
          <p
            className={status.kind === 'imported' ? 'status-ok' : 'notice'}
            role="status"
          >
            {status.kind === 'imported'
              ? messages.today.imported(status.count)
              : status.kind === 'invalid'
                ? messages.today.invalid
                : messages.today.failed}
          </p>
        ) : null}
      </div>
    </section>
  )
}
