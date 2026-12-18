import { useEffect, useState } from 'react'
import { loadDictionaryInstallStatus, startDictionaryInstall } from './dictionary-store'
import { useDictionaryInstall } from './useDictionaryInstall'

export function useDictionaryStatus() {
  const download = useDictionaryInstall()
  const [installed, setInstalled] = useState<boolean | null>(null)

  useEffect(() => {
    let active = true
    loadDictionaryInstallStatus()
      .then((status) => {
        if (active) setInstalled(status.installed)
      })
      .catch(() => {
        if (active) setInstalled(false)
      })
    return () => {
      active = false
    }
  }, [download.phase, download.version, download.completedChunks])

  return { installed, ready: installed !== null, download, install: startDictionaryInstall }
}
