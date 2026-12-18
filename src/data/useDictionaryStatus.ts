import { useEffect, useState } from 'react'
import { loadDictionaryInstallStatus, startDictionaryInstall } from './dictionary-store'
import { useDictionaryInstall } from './useDictionaryInstall'
import type { LanguageCode } from '../languages/config'

export function useDictionaryStatus(language: LanguageCode = 'fr') {
  const download = useDictionaryInstall(false, language)
  const [installed, setInstalled] = useState<boolean | null>(null)

  useEffect(() => {
    let active = true
    loadDictionaryInstallStatus(language)
      .then((status) => {
        if (active) setInstalled(status.installed)
      })
      .catch(() => {
        if (active) setInstalled(false)
      })
    return () => {
      active = false
    }
  }, [download.phase, download.version, download.completedChunks, language])

  return {
    installed,
    ready: installed !== null,
    download,
    install: () => startDictionaryInstall(language),
  }
}
