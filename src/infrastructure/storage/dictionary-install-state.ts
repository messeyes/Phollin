import type { LanguageCode } from '../../domain/language/config'
import type {
  DictionaryInstallErrorKind,
  DictionaryInstallState,
} from '../../domain/dictionary/package'

export class DictionaryInstallFailure extends Error {
  kind: DictionaryInstallErrorKind

  constructor(kind: DictionaryInstallErrorKind, message: string) {
    super(message)
    this.kind = kind
  }
}

export const initialState: DictionaryInstallState = {
  phase: 'idle',
  downloaded: 0,
  total: 0,
  completedChunks: 0,
  totalChunks: 0,
  version: null,
  updating: false,
  error: null,
}

const installStates = new Map<LanguageCode, DictionaryInstallState>()
const installListeners = new Set<() => void>()

function stateFor(language: LanguageCode): DictionaryInstallState {
  return installStates.get(language) ?? initialState
}

export function updateInstallState(
  language: LanguageCode,
  patch: Partial<DictionaryInstallState>,
): void {
  installStates.set(language, { ...stateFor(language), ...patch })
  for (const listener of installListeners) listener()
}

export function subscribeDictionaryInstall(listener: () => void): () => void {
  installListeners.add(listener)
  return () => {
    installListeners.delete(listener)
  }
}

export function getDictionaryInstallState(language: LanguageCode = 'fr'): DictionaryInstallState {
  return stateFor(language)
}

export function errorKind(error: unknown): DictionaryInstallErrorKind {
  if (error instanceof DictionaryInstallFailure) return error.kind
  const name = typeof error === 'object' && error !== null && 'name' in error ? String(error.name) : ''
  const message = error instanceof Error ? error.message : String(error)
  if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || /quota/i.test(message)) {
    return 'quota'
  }
  if (/not found|404|não encontrado|arquivo não/i.test(message)) {
    return 'notfound'
  }
  if (/hash/i.test(message)) {
    return 'hash'
  }
  if (error instanceof TypeError || /fetch|network|conexão|baixar/i.test(message)) {
    return 'network'
  }
  return 'invalid'
}

export function logFailure(context: string, error: unknown, response?: Response): void {
  const detail: Record<string, unknown> = { context }
  if (response) {
    detail.status = response.status
    detail.statusText = response.statusText
    detail.url = response.url
    detail.contentType = response.headers.get('content-type')
    detail.size = response.headers.get('content-length')
  }
  if (error instanceof Error) {
    detail.message = error.message
    detail.stack = error.stack
  } else {
    detail.message = String(error)
  }
  console.error('Falha no download do dicionário:', JSON.stringify(detail, null, 2))
}


