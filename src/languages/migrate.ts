import { db } from '../infrastructure/storage/db'
import { languageKey } from '../domain/language/config'

const LEGACY_SETTINGS_KEYS = ['flashcardLevel', 'dictionaryInstallation', 'dictionaryStaging', 'dictionaryStagingSlang', 'dictionarySlang', 'dictionaryLevels']
const LEGACY_META_KEYS = ['dictionaryInstallation', 'dictionaryStaging', 'dictionaryStagingSlang', 'dictionarySlang', 'dictionaryLevels']
const MIGRATION_MARKER = languageKey('fr', 'legacyMigrationV1')

function isLegacySettingKey(key: string): boolean {
  return LEGACY_SETTINGS_KEYS.includes(key) || key.startsWith('seenWords:')
}

export async function migrateLegacyLanguageData(): Promise<void> {
  const marker = await db.settings.get(MIGRATION_MARKER)
  if (marker?.value === true) return

  const settings = await db.settings.toArray()
  const copies = settings
    .filter((row) => !row.key.startsWith('phollin:') && isLegacySettingKey(row.key))
    .map((row) => ({ key: languageKey('fr', row.key), value: row.value }))

  const meta = await db.dictionaryMeta.toArray()
  const metaCopies = meta
    .filter((row) => !row.key.startsWith('phollin:') && LEGACY_META_KEYS.includes(row.key))
    .map((row) => ({ key: languageKey('fr', row.key), value: row.value }))

  if (copies.length > 0) await db.settings.bulkPut(copies)
  if (metaCopies.length > 0) await db.dictionaryMeta.bulkPut(metaCopies)
  await db.settings.put({ key: MIGRATION_MARKER, value: true })
}
