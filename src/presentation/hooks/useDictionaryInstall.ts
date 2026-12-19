import { useEffect, useSyncExternalStore } from 'react'
import { useServices } from '../../app/ServicesContext'
import type { LanguageCode } from '../../domain/language/config'

export function formatDictionarySize(bytes: number): string {
  if (bytes <= 0) return '0 MB'
  if (bytes >= 1_000_000_000) return `${(bytes / 1_000_000_000).toFixed(1)} GB`
  if (bytes < 1_000_000) return `${Math.max(1, Math.round(bytes / 1000))} KB`
  return `${Math.round(bytes / 1_000_000)} MB`
}

export function useDictionaryInstall(autoStart = false, language: LanguageCode = 'fr') {
  const { dictionary } = useServices()
  const state = useSyncExternalStore(
    dictionary.subscribeInstall,
    () => dictionary.installState(language),
    () => dictionary.installState(language),
  )

  useEffect(() => {
    if (autoStart) void dictionary.install(language)
  }, [autoStart, dictionary, language])

  return state
}
