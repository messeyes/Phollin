import { mkdtemp, readFile } from 'node:fs/promises'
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
      word: 'bonjour',
      normalized: 'bonjour',
      partOfSpeech: 'INTJ',
      translation: 'olá',
      definition: 'salutation',
      meanings: ['salutation', 'formule de politesse'],
      ipa: '/bɔ̃.ʒuʁ/',
      example: 'Bonjour à tous.',
      exampleTranslation: 'Olá a todos.',
      tags: ['argot'],
      forms: ['bonjours'],
    })
  })

  it('gera shards por letra sem acento e shard de gírias', async () => {
    const ptFile = await fixtureGz(
      `${JSON.stringify({
        word: 'garçon',
        lang_code: 'fr',
        pos: 'noun',
        translations: [{ lang: 'pt', word: 'menino' }],
        senses: [{ glosses: ['menino'] }],
        forms: [{ form: 'garçons', tags: [] }],
      })}\n${JSON.stringify({
        word: 'hello',
        lang_code: 'en',
        pos: 'noun',
        translations: [{ lang: 'pt', word: 'olá' }],
      })}\n`,
    )
    const frFile = await fixtureGz(
      `${JSON.stringify({
        word: 'garçon',
        lang_code: 'fr',
        pos: 'noun',
        senses: [{ glosses: ['jeune garçon'], tags: ['familiar'] }],
        sounds: [{ ipa: '/ɡaʁ.sɔ̃/' }],
        forms: [{ form: 'garçons', tags: [] }],
      })}\n`,
    )
    const outDir = await mkdtemp(join(tmpdir(), 'phollin-out-'))

    const result = await generateDictionary({ ptFile, frFile, outDir })
    const index = await readJson(join(outDir, 'index.json'))
    const shard = await readJson(join(outDir, 'g.json'))
    const slang = await readJson(join(outDir, 'slang.json'))

    expect(result.count).toBe(1)
    expect(index.letters).toEqual(['g'])
    expect(shard[0]).toMatchObject({
      word: 'garçon',
      normalized: 'garcon',
      translation: 'menino',
      definition: 'jeune garçon',
      ipa: '/ɡaʁ.sɔ̃/',
      forms: ['garçons'],
      tags: ['familiar'],
    })
    expect(slang).toHaveLength(1)
    expect(await readFile(join(outDir, 'index.json'), 'utf8')).toContain('CC BY-SA 4.0')
  })

  it('comprime registros e aguarda escrita assíncrona no stream', async () => {
    const compact = compactRecord('fr', {
      word: 'café',
      pos: 'noun',
      tags: ['masculine'],
      senses: [{ glosses: ['boisson'], tags: [], examples: [{ text: 'Un café.' }] }],
      sounds: [{ ipa: '/ka.fe/' }],
      forms: [{ form: 'cafés', tags: [] }],
      translations: [{ lang: 'de', word: 'Kaffee' }],
      extra: 'descartado',
    })

    expect(compact).not.toHaveProperty('extra')
    expect(compact.translations).toEqual([])
    expect(compact.edition).toBe('fr')

    const file = await fixtureGz(`${JSON.stringify({ word: 'a', lang_code: 'fr' })}\n`)
    const seen = []
    const result = await processJsonl(file, async (record) => {
      await Promise.resolve()
      seen.push(record.word)
    })

    expect(seen).toEqual(['a'])
    expect(result).toEqual({ records: 1, skipped: 0 })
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
