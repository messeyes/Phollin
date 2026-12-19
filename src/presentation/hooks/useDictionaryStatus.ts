import { useEffect, useState } from 'react'
import { loadDictionaryInstallStatus, startDictionaryInstall } from '../../infrastructure/storage/dictionary-store'
import { useDictionaryInstall } from './useDictionaryInstall'
import type { LanguageCode } from '../../domain/language/config'

export function useDictionaryStatus(language: LanguageCode = 'fr') {
  const download = useDictionaryInstall(false, language)
  const [status, setStatus] = useState<{ language: LanguageCode; installed: boolean } | null>(
    null,
  )

  useEffect(() => {
    let active = true
    loadDictionaryInstallStatus(language)
      .then((next) => {
        if (active) setStatus({ language, installed: next.installed })
      })
      .catch(() => {
        if (active) setStatus({ language, installed: false })
      })
    return () => {
      active = false
    }
  }, [download.phase, download.version, download.completedChunks, language])

  const installed = status?.language === language ? status.installed : null

  return {
    installed,
    ready: installed !== null,
    download,
    install: () => startDictionaryInstall(language),
  }
}
