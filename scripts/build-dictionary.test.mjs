import { createHash } from 'node:crypto'
import { mkdtemp, readFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  buildEntry,
  compactRecord,
  fixtureGz,
  generateDictionary,
  mapPos,
  normalizeWord,
  processJsonl,
  readJson,
} from './build-dictionary.mjs'

function sha256(content) {
  return createHash('sha256').update(content).digest('hex')
}

describe('gerador Wiktionary', () => {
  it('normaliza sem acento e mapeia classes gramaticais', () => {
    expect(normalizeWord('Éléphant')).toBe('elephant')
    expect(mapPos('noun')).toBe('NOUN')
    expect(mapPos('intj')).toBe('INTJ')
    expect(mapPos('desconhecido')).toBe('OTHER')
  })

  it('junta tradução pt, definição fr, IPA, exemplos e gírias', () => {
    const entry = buildEntry([
      {
        edition: 'pt',
        word: 'bonjour',
        pos: 'intj',
        translations: [{ lang: 'pt', word: 'olá' }],
        senses: [{ glosses: ['saudação'], tags: [] }],
        sounds: [],
        forms: [{ form: 'bonjours', tags: [] }],
      },
      {
        edition: 'fr',
        word: 'bonjour',
        pos: 'intj',
        senses: [
          {
            glosses: ['salutation', 'formule de politesse'],
            tags: ['argot'],
            examples: [{ text: 'Bonjour à tous.', translation: 'Olá a todos.' }],
          },
        ],
        sounds: [{ ipa: '/bɔ̃.ʒuʁ/' }],
        tags: [],
        forms: [{ form: 'bonjours', tags: [] }],
      },
    ])

    expect(entry).toMatchObject({
      id: 'wikt:bonjour:INTJ',
      word: 'bonjour',
      normalized: 'bonjour',
      partOfSpeech: 'INTJ',
      translation: 'olá',
      translations: ['olá', 'saudação'],
      meanings: ['salutation', 'formule de politesse'],
      ipa: '/bɔ̃.ʒuʁ/',
      example: 'Bonjour à tous.',
      exampleTranslation: 'Olá a todos.',
      tags: ['argot'],
      forms: ['bonjours'],
    })
  })

  it('usa glossas pt, nível, sinônimos, antônimos e etimologia da fonte', () => {
    const entry = buildEntry([
      {
        edition: 'pt',
        word: 'peluche',
        pos: 'noun',
        senses: [{ glosses: ['peluche, pelúcia:', 'brinquedo de pelúcia'] }],
        categories: ['Francês'],
      },
      {
        edition: 'fr',
        word: 'peluche',
        pos: 'noun',
        senses: [{ glosses: ['jouet en tissu'] }],
        tags: ['masculine', 'B1'],
        categories: ['Niveau B1', 'Jeux'],
        synonyms: ['doudou'],
        antonyms: ['vrai'],
        etymology_texts: ['De peler'],
      },
    ])

    expect(entry).toMatchObject({
      id: 'wikt:peluche:NOUN',
      translation: 'peluche',
      translations: ['peluche', 'pelúcia', 'brinquedo de pelúcia'],
      meanings: ['jouet en tissu'],
      level: 'B1',
      gender: 'masculine',
      synonyms: ['doudou'],
      antonyms: ['vrai'],
      etymology: ['De peler'],
      categories: ['Niveau B1', 'Jeux', 'Francês'],
    })
  })

  it('limita campos opcionais para manter a base abaixo de 1 GB', () => {
    const entry = buildEntry([
      {
        edition: 'pt',
        word: 'mot',
        pos: 'noun',
        senses: [{ glosses: ['um, dois, três, quatro, cinco'] }],
      },
      {
        edition: 'fr',
        word: 'mot',
        pos: 'noun',
        senses: [
          {
            glosses: Array.from({ length: 8 }, (_, index) => `sens ${index}`),
            examples: [
              { text: 'x'.repeat(300), translation: 'y'.repeat(300) },
            ],
          },
        ],
        tags: Array.from({ length: 40 }, (_, index) => `tag-${index}`),
        categories: Array.from({ length: 12 }, (_, index) => `Catégorie ${index}`),
        synonyms: Array.from({ length: 15 }, (_, index) => `syn-${index}`),
        antonyms: Array.from({ length: 15 }, (_, index) => `ant-${index}`),
        etymology_texts: ['x'.repeat(500), 'segunda'],
        forms: Array.from({ length: 40 }, (_, index) => ({ form: `mot-${index}` })),
      },
    ])

    expect(entry.definition).toBeUndefined()
    expect(entry.translations).toHaveLength(3)
    expect(entry.meanings).toHaveLength(4)
    expect(entry.example.length).toBeLessThanOrEqual(200)
    expect(entry.exampleTranslation.length).toBeLessThanOrEqual(160)
    expect(entry.categories).toHaveLength(3)
    expect(entry.synonyms).toHaveLength(4)
    expect(entry.antonyms).toHaveLength(4)
    expect(entry.forms).toHaveLength(16)
    expect(entry.tags.length).toBeLessThanOrEqual(12)
    expect(entry.etymology).toHaveLength(1)
    expect(entry.etymology[0].length).toBeLessThanOrEqual(160)
  })

  it('gera arquivos pequenos por letra com manifesto e hash', async () => {
    const words = ['garçon', 'gateau', 'glace']
    const ptFile = await fixtureGz(
      `${words
        .map(
          (word) =>
            `${JSON.stringify({
              word,
              lang_code: 'fr',
              pos: 'noun',
              senses: [{ glosses: [`palavra ${word}`] }],
            })}\n`,
        )
        .join('')}${JSON.stringify({
        word: 'hello',
        lang_code: 'en',
        pos: 'noun',
        senses: [{ glosses: ['olá'] }],
      })}\n`,
    )
    const frFile = await fixtureGz(
      `${words
        .map(
          (word) =>
            `${JSON.stringify({
              word,
              lang_code: 'fr',
              pos: 'noun',
              senses: [{ glosses: [`mot ${word}`], tags: ['familiar'] }],
              sounds: [{ ipa: '/test/' }],
            })}\n`,
        )
        .join('')}`,
    )
    const outDir = await mkdtemp(join(tmpdir(), 'phollin-out-'))

    const result = await generateDictionary({ ptFile, frFile, outDir, chunkSize: 2 })
    const manifest = await readJson(join(outDir, 'manifest.json'))
    const index = await readJson(join(outDir, 'index.json'))
    const first = await readFile(join(outDir, 'g-001.json'), 'utf8')
    const files = await readdir(outDir)

    expect(result.count).toBe(3)
    expect(index.letters).toEqual(['g'])
    expect(files).not.toContain('g.json')
    expect(manifest.chunks.map((chunk) => chunk.file)).toEqual(['g-001.json', 'g-002.json'])
    expect(manifest.chunks[0]).toMatchObject({ count: 2, sha256: sha256(first), bytes: Buffer.byteLength(first) })
    expect(JSON.parse(first)[0]).toMatchObject({
      word: 'garçon',
      normalized: 'garcon',
      translation: 'palavra garçon',
      meanings: ['mot garçon'],
      ipa: '/test/',
      forms: [],
      tags: ['familiar'],
    })
    expect(result.bytes).toBeGreaterThan(0)
  })

  it('limita entradas por letra priorizando nível e tradução', async () => {
    const words = ['gateau', 'glace', 'guitare', 'garcon']
    const ptFile = await fixtureGz('')
    const frFile = await fixtureGz(
      words
        .map((word, index) =>
          `${JSON.stringify({
            word,
            lang_code: 'fr',
            pos: 'noun',
            senses: [{ glosses: [`sens ${word}`] }],
            tags: index === 0 ? ['A1'] : [],
          })}\n`,
        )
        .join(''),
    )
    const outDir = await mkdtemp(join(tmpdir(), 'phollin-out-'))

    const result = await generateDictionary({ ptFile, frFile, outDir, maxEntriesPerLetter: 2 })
    const entries = JSON.parse(await readFile(join(outDir, 'g-001.json'), 'utf8'))

    expect(result.count).toBe(2)
    expect(entries.map((entry) => entry.word)).toEqual(['gateau', 'garcon'])
  })

  it('preserva a grafia original no id e agrupa cote, côte e côté separadamente', async () => {
    const words = ['cote', 'côte', 'côté']
    const ptFile = await fixtureGz('')
    const frFile = await fixtureGz(
      words
        .map(
          (word) =>
            `${JSON.stringify({
              word,
              lang_code: 'fr',
              pos: 'noun',
              senses: [{ glosses: [`sens ${word}`] }],
            })}\n`,
        )
        .join(''),
    )
    const outDir = await mkdtemp(join(tmpdir(), 'phollin-out-'))

    const result = await generateDictionary({ ptFile, frFile, outDir })
    const entries = JSON.parse(await readFile(join(outDir, 'c-001.json'), 'utf8'))

    expect(result.count).toBe(3)
    expect(entries.map((entry) => entry.id)).toEqual([
      'wikt:cote:NOUN',
      'wikt:côte:NOUN',
      'wikt:côté:NOUN',
    ])
    expect(entries.map((entry) => entry.meanings[0])).toEqual([
      'sens cote',
      'sens côte',
      'sens côté',
    ])
  })

  it('mescla significados de vários registros da mesma fonte e guarda áudio', () => {
    const entry = buildEntry([
      {
        edition: 'fr',
        word: 'café',
        pos: 'noun',
        senses: [{ glosses: ['boisson chaude'] }],
        sounds: [{ ipa: '/ka.fe/', mp3_url: 'https://example.test/cafe.mp3' }],
      },
      {
        edition: 'fr',
        word: 'café',
        pos: 'noun',
        senses: [{ glosses: ['graine de caféier'] }],
        sounds: [],
      },
      {
        edition: 'pt',
        word: 'café',
        pos: 'noun',
        translations: [{ lang: 'pt', word: 'café' }],
      },
      {
        edition: 'pt',
        word: 'café',
        pos: 'noun',
        translations: [{ lang: 'pt', word: 'grão' }],
      },
    ])

    expect(entry).toMatchObject({
      id: 'wikt:café:NOUN',
      normalized: 'cafe',
      meanings: ['boisson chaude', 'graine de caféier'],
      translations: ['café', 'grão'],
      ipa: '/ka.fe/',
      audio: 'https://example.test/cafe.mp3',
    })
  })

  it('comprime registros e aguarda escrita assíncrona no stream', async () => {
    const compact = compactRecord('pt', {
      word: 'café',
      pos: 'noun',
      tags: ['masculine'],
      senses: [{ glosses: ['boisson'], tags: [], examples: [{ text: 'Un café.' }] }],
      sounds: [{ ipa: '/ka.fe/' }],
      forms: [{ form: 'cafés', tags: [] }],
      translations: [{ lang: 'de', word: 'Kaffee' }],
      categories: ['Boissons'],
      synonyms: ['expresso'],
      antonyms: ['thé'],
      etymology_texts: ['Du latin'],
      extra: 'descartado',
    })

    expect(compact).not.toHaveProperty('extra')
    expect(compact.translations).toEqual([{ lang: 'pt', word: 'boisson' }])
    expect(compact.categories).toEqual(['Boissons'])
    expect(compact.synonyms).toEqual(['expresso'])
    expect(compact.antonyms).toEqual(['thé'])
    expect(compact.etymologyTexts).toEqual(['Du latin'])
    expect(compact.edition).toBe('pt')

    const file = await fixtureGz(`${JSON.stringify({ word: 'a', lang_code: 'fr' })}\n`)
    const seen = []
    const result = await processJsonl(file, async (record) => {
      await Promise.resolve()
      seen.push(record.word)
    })

    expect(seen).toEqual(['a'])
    expect(result).toEqual({ records: 1, skipped: 0 })
  })

  it('extrai traduções pt das glossas quando não há campo translations', () => {
    const compact = compactRecord('pt', {
      word: 'livre',
      pos: 'adj',
      senses: [{ glosses: ['livro, gratuito:', 'independente'] }],
    })

    expect(compact.translations).toEqual([
      { lang: 'pt', word: 'livro' },
      { lang: 'pt', word: 'gratuito' },
      { lang: 'pt', word: 'independente' },
    ])
  })

  it('processa JSONL comprimido e conta registros ignorados', async () => {
    const file = await fixtureGz(
      `${JSON.stringify({ word: 'a', lang_code: 'fr' })}\nnot json\n`,
    )
    const words = []
    const result = await processJsonl(file, (record) => words.push(record.word))

    expect(words).toEqual(['a'])
    expect(result).toEqual({ records: 1, skipped: 1 })
  })
})
