import type { ListeningResource } from '../domain/listening'
import { db } from './db'
import { LEGACY_LISTENING_IDS, LISTENING_RESOURCES } from './listening'

export const LISTENING_SEEDED_KEY = 'listeningResourcesSeededV2'

export async function loadListeningResources(): Promise<ListeningResource[]> {
  const seeded = await db.settings.get(LISTENING_SEEDED_KEY)

  if (seeded?.value === true) {
    return db.listeningResources.toArray()
  }

  await db.listeningResources.bulkDelete(LEGACY_LISTENING_IDS)
  const count = await db.listeningResources.count()
  if (count === 0) {
    await db.listeningResources.bulkPut(LISTENING_RESOURCES)
  }
  await db.settings.put({ key: LISTENING_SEEDED_KEY, value: true })

  return db.listeningResources.toArray()
}

export async function saveListeningResource(resource: ListeningResource): Promise<void> {
  await db.listeningResources.put(resource)
}

export async function removeListeningResource(id: string): Promise<void> {
  await db.listeningResources.delete(id)
}

export function newListeningResource(): ListeningResource {
  return {
    id: `listening:${crypto.randomUUID()}`,
    title: '',
    description: '',
    kind: 'podcast',
    level: 'A1',
    url: '',
    source: '',
  }
}
