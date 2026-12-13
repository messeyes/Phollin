export type LocalDate = string

export function toLocalDate(date: Date): LocalDate {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseLocalDate(value: LocalDate): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function addDays(date: LocalDate, days: number): LocalDate {
  const parsed = parseLocalDate(date)
  parsed.setDate(parsed.getDate() + days)
  return toLocalDate(parsed)
}

export function todayLocal(now: Date = new Date()): LocalDate {
  return toLocalDate(now)
}
