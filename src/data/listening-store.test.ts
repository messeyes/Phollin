import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { LISTENING_RESOURCES } from './listening'
import {
  loadListeningResources,
  newListeningResource,
  removeListeningResource,
  saveListeningResource,
} from './listening-store'

beforeEach(async () => {
  await Promise.all([db.settings.clear(), db.listeningResources.clear()])
})

afterAll(async () => {
  await db.delete()
})

describe('recursos de listening no IndexedDB', () => {
  it('sem uma única vez e preserva edições e apagamentos', async () => {
    const first = await loadListeningResources()
    expect(first).toHaveLength(LISTENING_RESOURCES.length)

    const changed = { ...first[0], title: 'Coffee Break French (editado)' }
    await saveListeningResource(changed)
    await removeListeningResource(first[1].id)
    await db.listeningResources.clear()

    const second = await loadListeningResources()
    expect(second).toHaveLength(0)
  })

  it('salva, edita e apaga recursos personalizados', async () => {
    await loadListeningResources()

    const resource = {
      ...newListeningResource(),
      title: 'Meu podcast',
      description: 'Podcast salvo pelo usuário.',
      kind: 'podcast' as const,
      level: 'B2' as const,
      url: 'https://example.com/podcast',
      source: 'Exemplo',
    }
    await saveListeningResource(resource)

    const saved = await db.listeningResources.get(resource.id)
    expect(saved?.title).toBe('Meu podcast')

    await saveListeningResource({ ...resource, title: 'Meu podcast editado' })
    expect((await db.listeningResources.get(resource.id))?.title).toBe(
      'Meu podcast editado',
    )

    await removeListeningResource(resource.id)
    expect(await db.listeningResources.get(resource.id)).toBeUndefined()
  })
})
