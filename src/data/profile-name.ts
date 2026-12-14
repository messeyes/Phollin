import { db } from './db'

const PROFILE_NAME_KEY = 'profileName'

export async function loadProfileName(): Promise<string> {
  const row = await db.settings.get(PROFILE_NAME_KEY)
  return typeof row?.value === 'string' ? row.value.trim() : ''
}

export async function saveProfileName(name: string): Promise<void> {
  const clean = name.trim()

  if (!clean) {
    await db.settings.delete(PROFILE_NAME_KEY)
    return
  }

  await db.settings.put({ key: PROFILE_NAME_KEY, value: clean })
}

export function profileInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)

  if (words.length === 0) return 'FR'

  return words
    .slice(0, 2)
    .map((word) => word.charAt(0).toLocaleUpperCase('pt-BR'))
    .join('')
}
