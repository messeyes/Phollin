import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from './db'
import {
  getDictionaryInstallState,
  installDictionary,
  loadDictionaryInstallStatus,
  loadDictionarySlangEntries,
} from './dictionary-store'
import type { WiktionaryEntry } from '../../domain/wiktionary'

function entry(
  word: string,
  partOfSpeech: WiktionaryEntry['partOfSpeech'],
  translations: string[],
  forms: string[] = [],
): WiktionaryEntry {
  return {
    id: `wikt:${word}:${partOfSpeech}`,
    word,
    normalized: word,
    partOfSpeech,
    translations,
    meanings: [`definition of ${word}`],
    tags: [],
    forms,
  }
}

async function hash(body: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body))
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

async function mockFiles(files: Record<string, string>) {
  const fetchMock = vi.fn(async (input: string | URL | Request) => {
    const file = String(input).split('/').pop() ?? ''
    const body = files[file]
    if (body === undefined) return new Response('', { status: 404 })
    return new Response(body, { status: 200 })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

async function withManifest(entries: WiktionaryEntry[], version = 'v1') {
  const body = JSON.stringify(entries)
  const slang = entries.filter((item) => item.tags.includes('argot'))
  const files: Record<string, string> = {
    'a-001.json': body,
    'slang.json': JSON.stringify(slang),
    'manifest.json': JSON.stringify({
      version,
      source: 'kaikki.org',
      license: 'CC BY-SA 4.0',
      count: entries.length,
      slangCount: 0,
      chunks: [
        {
          file: 'a-001.json',
          count: entries.length,
          bytes: new TextEncoder().encode(body).length,
          sha256: await hash(body),
        },
      ],
    }),
  }
  return mockFiles(files)
}

async function manifestFiles(
  version: string,
  chunks: { name: string; entries: WiktionaryEntry[] }[],
  slang: WiktionaryEntry[] = [],
) {
  const files: Record<string, string> = {
    'slang.json': JSON.stringify(slang),
  }
  const manifestChunks = []

  for (const chunk of chunks) {
    const body = JSON.stringify(chunk.entries)
    files[chunk.name] = body
    manifestChunks.push({
      file: chunk.name,
      count: chunk.entries.length,
      bytes: new TextEncoder().encode(body).length,
      sha256: await hash(body),
    })
  }

  files['manifest.json'] = JSON.stringify({
    version,
    source: 'kaikki.org',
    license: 'CC BY-SA 4.0',
    count: chunks.reduce((total, chunk) => total + chunk.entries.length, 0),
    slangCount: slang.length,
    chunks: manifestChunks,
  })
  return files
}

beforeEach(async () => {
  await Promise.all([
    db.dictionaryEntries.clear(),
    db.dictionaryStageEntries.clear(),
    db.dictionaryMeta.clear(),
    db.dictionaryIndex.clear(),
  ])
  vi.unstubAllGlobals()
})

afterAll(async () => {
  vi.unstubAllGlobals()
  await db.delete()
})

describe('instalação do dicionário local', () => {
  it('instala arquivos verificados e marca a base como instalada', async () => {
    const entries = [
      entry('bonjour', 'INTJ', ['olá'], ['bonjours']),
      entry('merci', 'INTJ', ['obrigado']),
    ]
    await withManifest(entries)
    const progress: number[] = []

    await installDictionary((done) => progress.push(done))

    const status = await loadDictionaryInstallStatus()
    expect(status.installed).toBe(true)
    expect(status.version).toBe('v1')
    expect(status.count).toBe(2)
    expect(progress).toEqual([1])
    expect(await db.dictionaryEntries.count()).toBe(2)
    const saved = await db.dictionaryEntries.get('wikt:bonjour:INTJ')
    expect(saved?.searchKeys).toContain('bonjour')
    expect(saved?.searchKeys).toContain('bonjours')
    expect(saved?.searchKeys).toContain('ola')
  })

  it('guarda as gírias no armazenamento local', async () => {
    const slangEntry = {
      ...entry('merci', 'INTJ', ['obrigado']),
      tags: ['argot'],
    }
    await withManifest([slangEntry])

    await installDictionary()

    expect(await loadDictionarySlangEntries()).toEqual([slangEntry])
  })

  it('não baixa arquivos quando a mesma versão já está instalada', async () => {
    await withManifest([entry('merci', 'INTJ', ['obrigado'])])
    await installDictionary()

    const fetchMock = await withManifest([entry('merci', 'INTJ', ['obrigado'])])
    await installDictionary()

    expect(fetchMock.mock.calls.some(([input]) => String(input).endsWith('a-001.json'))).toBe(
      false,
    )
  })

  it('rejeita arquivo com hash diferente', async () => {
    const entries = [entry('merci', 'INTJ', ['obrigado'])]
    const body = JSON.stringify(entries)
    const files: Record<string, string> = {
      'a-001.json': body,
      'manifest.json': JSON.stringify({
        version: 'v1',
        source: 'kaikki.org',
        license: 'CC BY-SA 4.0',
        count: entries.length,
        slangCount: 0,
        chunks: [
          {
            file: 'a-001.json',
            count: entries.length,
            bytes: new TextEncoder().encode(body).length,
            sha256: await hash(body),
          },
        ],
      }),
    }
    await mockFiles(files)
    const manifest = JSON.parse(files['manifest.json'])
    manifest.chunks[0].sha256 = 'invalid'
    files['manifest.json'] = JSON.stringify(manifest)

    await expect(installDictionary()).rejects.toThrow(/hash/i)
    expect(getDictionaryInstallState().error).toBe('hash')
    expect(await db.dictionaryEntries.count()).toBe(0)
    expect((await loadDictionaryInstallStatus()).installed).toBe(false)
  })

  it('classifica erro de arquivo não encontrado e permite tentar de novo', async () => {
    const entries = [entry('merci', 'INTJ', ['obrigado'])]
    const body = JSON.stringify(entries)
    const files: Record<string, string> = {
      'manifest.json': JSON.stringify({
        version: 'v1',
        source: 'kaikki.org',
        license: 'CC BY-SA 4.0',
        count: entries.length,
        slangCount: 0,
        chunks: [
          {
            file: 'a-001.json',
            count: entries.length,
            bytes: new TextEncoder().encode(body).length,
            sha256: await hash(body),
          },
        ],
      }),
    }
    await mockFiles(files)

    await expect(installDictionary()).rejects.toThrow()
    expect(getDictionaryInstallState().phase).toBe('error')
    expect(getDictionaryInstallState().error).toBe('notfound')

    const complete = { ...files, 'a-001.json': body, 'slang.json': JSON.stringify([]) }
    await mockFiles(complete)
    await installDictionary()
    expect(getDictionaryInstallState().phase).toBe('complete')
  })

  it('codifica nomes de arquivo com # na URL de download', async () => {
    const entries = [entry('merci', 'INTJ', ['obrigado'])]
    const body = JSON.stringify(entries)
    const files: Record<string, string> = {
      ['#-001.json']: body,
      'slang.json': JSON.stringify([]),
      'manifest.json': JSON.stringify({
        version: 'v1',
        source: 'kaikki.org',
        license: 'CC BY-SA 4.0',
        count: entries.length,
        slangCount: 0,
        chunks: [
          {
            file: '#-001.json',
            count: entries.length,
            bytes: new TextEncoder().encode(body).length,
            sha256: await hash(body),
          },
        ],
      }),
    }
    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request) => {
        calls.push(String(input))
        const file = decodeURIComponent(String(input).split('/').pop() ?? '')
        const b = files[file]
        if (b === undefined) return new Response('', { status: 404 })
        return new Response(b, { status: 200 })
      }),
    )

    await installDictionary()

    expect(calls.some((url) => url.includes('%23'))).toBe(true)
    expect(calls.some((url) => url.includes('#-001.json'))).toBe(false)
    expect((await loadDictionaryInstallStatus()).installed).toBe(true)
  })

  it('substitui entradas antigas quando a versão muda', async () => {
    await withManifest([entry('bonjour', 'INTJ', ['olá'])])
    await installDictionary()

    await withManifest([entry('merci', 'INTJ', ['obrigado'])], 'v2')
    await installDictionary()

    expect(await db.dictionaryEntries.count()).toBe(1)
    expect(await db.dictionaryEntries.get('wikt:bonjour:INTJ')).toBeUndefined()
    expect((await loadDictionaryInstallStatus()).version).toBe('v2')
    expect(await db.dictionaryStageEntries.count()).toBe(0)
  })

  it('pede armazenamento persistente ao instalar', async () => {
    const persist = vi.fn(async () => true)
    vi.stubGlobal('navigator', { storage: { persist } })
    await withManifest([entry('merci', 'INTJ', ['obrigado'])])

    await installDictionary()

    expect(persist).toHaveBeenCalled()
  })

  it('deixa as partes já baixadas pesquisáveis e retoma de onde parou', async () => {
    const files = await manifestFiles('v1', [
      { name: 'a-001.json', entries: [entry('bonjour', 'INTJ', ['olá'])] },
      { name: 'm-001.json', entries: [entry('merci', 'INTJ', ['obrigado'])] },
    ])
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request) => {
        const file = String(input).split('/').pop() ?? ''
        if (file === 'm-001.json') return new Response('', { status: 500 })
        const body = files[file]
        return body === undefined ? new Response('', { status: 404 }) : new Response(body)
      }),
    )

    await expect(installDictionary()).rejects.toThrow()

    const partial = await loadDictionaryInstallStatus()
    expect(partial.installed).toBe(false)
    expect(await db.dictionaryEntries.count()).toBe(1)
    expect(await db.dictionaryEntries.get('wikt:bonjour:INTJ')).toBeDefined()

    const full = await manifestFiles('v1', [
      { name: 'a-001.json', entries: [entry('bonjour', 'INTJ', ['olá'])] },
      { name: 'm-001.json', entries: [entry('merci', 'INTJ', ['obrigado'])] },
    ])
    const resumeFetch = await mockFiles(full)
    await installDictionary()

    expect(resumeFetch.mock.calls.some(([input]) => String(input).endsWith('a-001.json'))).toBe(
      false,
    )
    expect(await db.dictionaryEntries.count()).toBe(2)
    expect((await loadDictionaryInstallStatus()).installed).toBe(true)
  })

  it('mantém o dicionário atual intacto durante atualização incompleta', async () => {
    const oldEntries = [entry('bonjour', 'INTJ', ['olá'])]
    await withManifest(oldEntries)
    await installDictionary()

    const nextFiles = await manifestFiles('v2', [
      { name: 'm-001.json', entries: [entry('merci', 'INTJ', ['obrigado'])] },
      { name: 's-001.json', entries: [entry('salut', 'INTJ', ['oi'])] },
    ])
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request) => {
        const file = String(input).split('/').pop() ?? ''
        if (file === 's-001.json') return new Response('', { status: 500 })
        const body = nextFiles[file]
        return body === undefined ? new Response('', { status: 404 }) : new Response(body)
      }),
    )

    await expect(installDictionary()).rejects.toThrow()

    expect((await loadDictionaryInstallStatus()).version).toBe('v1')
    expect(await db.dictionaryEntries.get('wikt:bonjour:INTJ')).toBeDefined()
    expect(await db.dictionaryEntries.get('wikt:merci:INTJ')).toBeUndefined()

    const completeFiles = await manifestFiles('v2', [
      { name: 'm-001.json', entries: [entry('merci', 'INTJ', ['obrigado'])] },
      { name: 's-001.json', entries: [entry('salut', 'INTJ', ['oi'])] },
    ])
    const finishFetch = await mockFiles(completeFiles)
    await installDictionary()

    expect(finishFetch.mock.calls.some(([input]) => String(input).endsWith('m-001.json'))).toBe(
      false,
    )
    expect(await db.dictionaryEntries.get('wikt:bonjour:INTJ')).toBeUndefined()
    expect(await db.dictionaryEntries.get('wikt:merci:INTJ')).toBeDefined()
    expect(await db.dictionaryEntries.get('wikt:salut:INTJ')).toBeDefined()
    expect(await db.dictionaryStageEntries.count()).toBe(0)
    expect((await loadDictionaryInstallStatus()).version).toBe('v2')
  })

  it('classifica erro de falta de espaço e permite tentar de novo', async () => {
    await withManifest([entry('merci', 'INTJ', ['obrigado'])])
    const spy = vi
      .spyOn(db.dictionaryEntries, 'bulkPut')
      .mockRejectedValueOnce(new DOMException('QuotaExceededError', 'QuotaExceededError'))

    await expect(installDictionary()).rejects.toThrow()
    spy.mockRestore()

    expect(getDictionaryInstallState().phase).toBe('error')
    expect(getDictionaryInstallState().error).toBe('quota')

    await installDictionary()
    expect(getDictionaryInstallState().phase).toBe('complete')
  })
})
