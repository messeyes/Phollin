import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { LEGACY_LISTENING_IDS, LISTENING_RESOURCES } from './listening'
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

    const changed = { ...first[0], title: 'InnerFrench (editado)' }
    await saveListeningResource(changed)
    await removeListeningResource(first[1].id)
    await db.listeningResources.clear()

    const second = await loadListeningResources()
    expect(second).toHaveLength(0)
  })

  it('remove cursos antigos e preserva recursos do usuário', async () => {
    await db.settings.put({ key: 'listeningResourcesSeeded', value: true })
    await db.listeningResources.bulkPut([
      LISTENING_RESOURCES[0],
      ...LEGACY_LISTENING_IDS.map((id) => ({ ...LISTENING_RESOURCES[0], id })),
      { ...newListeningResource(), id: 'meu-podcast', title: 'Meu podcast' },
    ])

    const loaded = await loadListeningResources()
    expect(loaded.map((item) => item.id)).toEqual([
      LISTENING_RESOURCES[0].id,
      'meu-podcast',
    ])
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
