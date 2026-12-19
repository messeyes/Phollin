import { useEffect, useState } from 'react'
import { useServices } from '../../app/ServicesContext'
import type { LanguageCode } from '../../domain/language/config'
import { useDictionaryInstall } from './useDictionaryInstall'

export function useDictionaryStatus(language: LanguageCode = 'fr') {
  const { dictionary } = useServices()
  const download = useDictionaryInstall(false, language)
  const [status, setStatus] = useState<{ language: LanguageCode; installed: boolean } | null>(
    null,
  )

  useEffect(() => {
    let active = true
    dictionary
      .loadStatus(language)
      .then((next) => {
        if (active) setStatus({ language, installed: next.installed })
      })
      .catch(() => {
        if (active) setStatus({ language, installed: false })
      })
    return () => {
      active = false
    }
  }, [dictionary, download.phase, download.version, download.completedChunks, language])

  const installed = status?.language === language ? status.installed : null

  return {
    installed,
    ready: installed !== null,
    download,
    install: () => dictionary.install(language),
  }
}
