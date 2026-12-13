import { parseLocalDate, toLocalDate } from '../domain/dates'
import { MIN_EASE, type ReviewProgress } from '../domain/review'

export const PROGRESS_EXPORT_VERSION = 1

export interface ProgressExport {
  version: typeof PROGRESS_EXPORT_VERSION
  exportedAt: string
  progress: ReviewProgress[]
}

export type ProgressImportResult =
  | { ok: true; progress: ReviewProgress[] }
  | { ok: false }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isValidLocalDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false

  const date = parseLocalDate(value)
  return !Number.isNaN(date.getTime()) && toLocalDate(date) === value
}

function parseItem(value: unknown): ReviewProgress | null {
  if (!isRecord(value)) return null

  const { id, ease, interval, repetitions, nextReview, introducedOn } = value

  if (typeof id !== 'string' || id.length === 0) return null
  if (typeof ease !== 'number' || !Number.isFinite(ease) || ease < MIN_EASE) return null
  if (typeof interval !== 'number' || !Number.isInteger(interval) || interval < 0) return null
  if (
    typeof repetitions !== 'number' ||
    !Number.isInteger(repetitions) ||
    repetitions < 0
  ) {
    return null
  }

  const item: ReviewProgress = { id, ease, interval, repetitions }

  if (nextReview !== undefined) {
    if (!isValidLocalDate(nextReview)) return null
    item.nextReview = nextReview
  }

  if (introducedOn !== undefined) {
    if (!isValidLocalDate(introducedOn)) return null
    item.introducedOn = introducedOn
  }

  return item
}

export function serializeProgress(
  progress: Iterable<ReviewProgress>,
  exportedAt = new Date(),
): string {
  const data: ProgressExport = {
    version: PROGRESS_EXPORT_VERSION,
    exportedAt: exportedAt.toISOString(),
    progress: Array.from(progress),
  }

  return JSON.stringify(data, null, 2)
}

export function parseProgressExport(text: string): ProgressImportResult {
  let data: unknown

  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false }
  }

  if (
    !isRecord(data) ||
    data.version !== PROGRESS_EXPORT_VERSION ||
    !Array.isArray(data.progress)
  ) {
    return { ok: false }
  }

  const progress: ReviewProgress[] = []
  const ids = new Set<string>()

  for (const raw of data.progress) {
    const item = parseItem(raw)

    if (!item || ids.has(item.id)) return { ok: false }

    ids.add(item.id)
    progress.push(item)
  }

  return { ok: true, progress }
}
