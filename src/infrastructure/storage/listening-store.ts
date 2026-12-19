import type { ListeningResource } from '../../domain/listening'
import { db } from './db'
import { LEGACY_LISTENING_IDS, LISTENING_RESOURCES_BY_LANGUAGE } from './listening'
import { languageKey, LANGUAGES, type LanguageCode } from '../../domain/language/config'

const LISTENING_SEEDED_KEY = 'listeningResourcesSeededV2'

async function allForLanguage(language: LanguageCode): Promise<ListeningResource[]> {
  const rows = await db.listeningResources.toArray()
  return rows.filter((row) => (row.language ?? 'fr') === language)
}

export async function loadListeningResources(
  language: LanguageCode = 'fr',
): Promise<ListeningResource[]> {
  const key = languageKey(language, LISTENING_SEEDED_KEY)
  let seeded = await db.settings.get(key)
  if (!seeded && language === 'fr') seeded = await db.settings.get(LISTENING_SEEDED_KEY)

  if (seeded?.value === true) {
    return allForLanguage(language)
  }

  if (language === 'fr') await db.listeningResources.bulkDelete(LEGACY_LISTENING_IDS)
  const count = (await allForLanguage(language)).length
  if (count === 0) {
    await db.listeningResources.bulkPut(LISTENING_RESOURCES_BY_LANGUAGE[language])
  }
  await db.settings.put({ key, value: true })

  return allForLanguage(language)
}

export async function saveListeningResource(resource: ListeningResource): Promise<void> {
  await db.listeningResources.put(resource)
}

export async function removeListeningResource(id: string): Promise<void> {
  await db.listeningResources.delete(id)
}

export function newListeningResource(language: LanguageCode = 'fr'): ListeningResource {
  return {
    id: `listening:${language}:${crypto.randomUUID()}`,
    language,
    title: '',
    description: '',
    kind: 'podcast',
    level: LANGUAGES[language].levels[0],
    url: '',
    source: '',
  }
}
