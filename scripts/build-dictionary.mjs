import { createHash } from 'node:crypto'
import { appendFile, mkdir, mkdtemp, readdir, readFile, rm, stat, unlink, writeFile } from 'node:fs/promises'
import { createReadStream, createWriteStream } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { pathToFileURL } from 'node:url'
import { createGunzip, gzipSync } from 'node:zlib'
import { buildLevelsIndex } from './build-levels.mjs'

const PT_URL = 'https://kaikki.org/dictionary/downloads/pt/pt-extract.jsonl.gz'
const FR_URL = 'https://kaikki.org/dictionary/downloads/fr/fr-extract.jsonl.gz'
const MAX_MEANINGS = 4
const MAX_TRANSLATIONS = 3
const MAX_EXAMPLE_CHARS = 200
const MAX_EXAMPLE_TRANSLATION_CHARS = 160
const MAX_BYTES = 1_000_000_000
const DEFAULT_CHUNK_SIZE = 2000
const DEFAULT_MAX_ENTRIES_PER_LETTER = 6000
const MAX_TAGS = 12
const MAX_FORMS = 16
const MAX_CATEGORIES = 3
const MAX_RELATIONS = 4
const MAX_ETYMOLOGY_CHARS = 160

const POS_MAP = {
  noun: 'NOUN',
  verb: 'VERB',
  adj: 'ADJ',
  adjective: 'ADJ',
  adv: 'ADV',
  adverb: 'ADV',
  pron: 'PRON',
  pronoun: 'PRON',
  det: 'DET',
  determiner: 'DET',
  prep: 'PREP',
  preposition: 'PREP',
  conj: 'CONJ',
  conjunction: 'CONJ',
  intj: 'INTJ',
  interj: 'INTJ',
  interjection: 'INTJ',
  num: 'NUM',
  numeral: 'NUM',
  phrase: 'OTHER',
  proverb: 'OTHER',
  expression: 'OTHER',
}

export function normalizeWord(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('fr')
    .trim()
}

export function mapPos(value) {
  return POS_MAP[value] ?? 'OTHER'
}

function stringList(value) {
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : []
}

function wordList(value) {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => (typeof item === 'string' ? item : item?.word))
    .filter((item) => typeof item === 'string' && item.trim())
    .map((item) => item.trim())
}

function uniqueLimited(values, limit) {
  return [...new Set(values)].slice(0, limit)
}

const PRIORITY_TAGS = new Set([
  'masculine',
  'feminine',
  'familiar',
  'argot',
  'slang',
  'informal',
  'colloquial',
  'vulgar',
  'A1',
  'A2',
  'B1',
  'B2',
  'C1',
  'C2',
])

function limitedTags(values) {
  const unique = [...new Set(values)]
  const priority = unique.filter((tag) => PRIORITY_TAGS.has(tag) || /^(A1|A2|B1|B2|C1|C2)$/i.test(tag))
  const rest = unique.filter((tag) => !priority.includes(tag))
  return [...priority, ...rest].slice(0, MAX_TAGS)
}

function limitedEtymology(values) {
  const first = values.find((value) => typeof value === 'string' && value.trim())
  return first ? [first.trim().slice(0, MAX_ETYMOLOGY_CHARS)] : []
}

function cleanGloss(value) {
  return value.trim().replace(/:\s*$/, '').trim()
}

function glossTranslations(record) {
  const words = []
  for (const sense of record.senses ?? []) {
    for (const gloss of stringList(sense.glosses)) {
      for (const part of cleanGloss(gloss).split(/[,;]/)) {
        const word = part.trim()
        if (word) words.push(word)
      }
    }
  }
  return [...new Set(words)].slice(0, MAX_TRANSLATIONS)
}

function cefrLevel(tags, categories) {
  const direct = tags.find((tag) => /^(A1|A2|B1|B2|C1|C2)$/i.test(tag))
  if (direct) return direct.toUpperCase()
  for (const category of categories) {
    const match = category.match(/\b([A-C][12])\b/i)
    if (match) return match[1].toUpperCase()
  }
  return undefined
}

function soundAudio(sound) {
  for (const value of [sound?.audio, sound?.mp3_url, sound?.ogg_url]) {
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return undefined
}

export function compactRecord(edition, record) {
  const explicit = edition === 'pt'
    ? (record.translations ?? [])
        .filter((item) => item?.lang === 'pt' && typeof item.word === 'string' && item.word.trim())
        .map((item) => item.word.trim())
    : []
  const translations = [...new Set([...explicit, ...glossTranslations(record)])].slice(
    0,
    MAX_TRANSLATIONS,
  )

  return {
    edition,
    word: record.word,
    pos: record.pos,
    tags: stringList(record.tags),
    categories: stringList(record.categories),
    translations: edition === 'pt' ? translations.map((word) => ({ lang: 'pt', word })) : [],
    senses: (record.senses ?? []).map((sense) => ({
      glosses: stringList(sense.glosses),
      tags: stringList(sense.tags),
      examples: (sense.examples ?? [])
        .map((item) => ({
          text: typeof item?.text === 'string' ? item.text.trim() : '',
          translation:
            typeof item?.translation === 'string' ? item.translation.trim() : undefined,
        }))
        .filter((item) => item.text),
    })),
    sounds: (record.sounds ?? [])
      .map((sound) => {
        const ipa = typeof sound?.ipa === 'string' ? sound.ipa : undefined
        const audio = soundAudio(sound)
        return ipa || audio ? { ...(ipa ? { ipa } : {}), ...(audio ? { audio } : {}) } : null
      })
      .filter(Boolean),
    forms: (record.forms ?? [])
      .map((form) => ({
        form: typeof form?.form === 'string' ? form.form.trim() : '',
        tags: stringList(form.tags),
      }))
      .filter((form) => form.form),
    synonyms: wordList(record.synonyms),
    antonyms: wordList(record.antonyms),
    etymologyTexts: stringList(record.etymology_texts),
  }
}

function allTags(record) {
  const tags = [...stringList(record.tags)]
  for (const sense of record.senses ?? []) {
    tags.push(...stringList(sense.tags))
  }
  for (const form of record.forms ?? []) {
    tags.push(...stringList(form.tags))
  }
  return [...new Set(tags)]
}

export function extractFrenchData(record) {
  const meanings = []
  let example
  let exampleTranslation

  for (const sense of record.senses ?? []) {
    for (const gloss of sense.glosses ?? []) {
      if (typeof gloss === 'string' && gloss.trim()) meanings.push(cleanGloss(gloss))
    }
    if (!example) {
      for (const item of sense.examples ?? []) {
        if (typeof item?.text === 'string' && item.text.trim()) {
          example = item.text.trim().slice(0, MAX_EXAMPLE_CHARS)
          exampleTranslation =
            typeof item.translation === 'string'
              ? item.translation.trim().slice(0, MAX_EXAMPLE_TRANSLATION_CHARS)
              : undefined
          break
        }
      }
    }
  }

  const ipa = (record.sounds ?? []).find((sound) => typeof sound?.ipa === 'string')?.ipa
  const audio = (record.sounds ?? []).map(soundAudio).find(Boolean)
  const tags = allTags(record)
  const categories = stringList(record.categories)
  const gender = tags.find((tag) => tag === 'masculine' || tag === 'feminine')
  const forms = (record.forms ?? [])
    .map((form) => (typeof form?.form === 'string' ? form.form.trim() : ''))
    .filter(Boolean)

  return {
    meanings: [...new Set(meanings)].slice(0, MAX_MEANINGS),
    example,
    exampleTranslation: exampleTranslation || undefined,
    ipa: ipa || undefined,
    audio: audio || undefined,
    gender,
    tags: limitedTags(tags),
    categories: uniqueLimited(categories, MAX_CATEGORIES),
    level: cefrLevel(tags, categories),
    forms: uniqueLimited(forms, MAX_FORMS),
    synonyms: uniqueLimited(wordList(record.synonyms), MAX_RELATIONS),
    antonyms: uniqueLimited(wordList(record.antonyms), MAX_RELATIONS),
    etymology: limitedEtymology(stringList(record.etymology_texts)),
  }
}

function mergeFrenchData(records) {
  const data = records.map(extractFrenchData)
  if (data.length === 0) return null
  if (data.length === 1) return data[0]

  return {
    meanings: uniqueLimited(
      data.flatMap((item) => item.meanings),
      MAX_MEANINGS,
    ),
    example: data.find((item) => item.example)?.example,
    exampleTranslation: data.find((item) => item.exampleTranslation)?.exampleTranslation,
    ipa: data.find((item) => item.ipa)?.ipa,
    audio: data.find((item) => item.audio)?.audio,
    gender: data.find((item) => item.gender)?.gender,
    tags: limitedTags(data.flatMap((item) => item.tags)),
    categories: uniqueLimited(
      data.flatMap((item) => item.categories),
      MAX_CATEGORIES,
    ),
    level: data.find((item) => item.level)?.level,
    forms: uniqueLimited(
      data.flatMap((item) => item.forms),
      MAX_FORMS,
    ),
    synonyms: uniqueLimited(
      data.flatMap((item) => item.synonyms),
      MAX_RELATIONS,
    ),
    antonyms: uniqueLimited(
      data.flatMap((item) => item.antonyms),
      MAX_RELATIONS,
    ),
    etymology: limitedEtymology(data.flatMap((item) => item.etymology)),
  }
}

function translationsFor(record) {
  return compactRecord('pt', record).translations.map((item) => item.word)
}

export function buildEntry(records) {
  const frenchRecords = records.filter((record) => record.edition === 'fr')
  const portugueseRecords = records.filter((record) => record.edition === 'pt')
  const source = frenchRecords[0] ?? portugueseRecords[0]
  if (!source) return null

  const frData = mergeFrenchData(frenchRecords)
  const ptData = mergeFrenchData(portugueseRecords)
  const translations = uniqueLimited(
    portugueseRecords.flatMap(translationsFor),
    MAX_TRANSLATIONS,
  )
  const translation = translations[0]
  const meanings = frData?.meanings ?? []

  if (!translation && meanings.length === 0) return null

  const word = (source.word ?? '').trim()
  if (!word) return null

  const normalized = normalizeWord(word)
  const partOfSpeech = mapPos(source.pos)
  const tags = limitedTags([...(frData?.tags ?? []), ...(ptData?.tags ?? [])])
  const categories = uniqueLimited(
    [...(frData?.categories ?? []), ...(ptData?.categories ?? [])],
    MAX_CATEGORIES,
  )
  const forms = uniqueLimited(
    [...(frData?.forms ?? []), ...(ptData?.forms ?? [])],
    MAX_FORMS,
  )
  const synonyms = uniqueLimited(
    [...(frData?.synonyms ?? []), ...(ptData?.synonyms ?? [])],
    MAX_RELATIONS,
  )
  const antonyms = uniqueLimited(
    [...(frData?.antonyms ?? []), ...(ptData?.antonyms ?? [])],
    MAX_RELATIONS,
  )
  const etymology = limitedEtymology([
    ...(frData?.etymology ?? []),
    ...(ptData?.etymology ?? []),
  ])
  const ipa = frData?.ipa ?? ptData?.ipa
  const audio = frData?.audio ?? ptData?.audio
  const gender = frData?.gender ?? ptData?.gender
  const level = frData?.level ?? ptData?.level

  return {
    id: `wikt:${word}:${partOfSpeech}`,
    word,
    normalized,
    partOfSpeech,
    ...(gender ? { gender } : {}),
    ...(ipa ? { ipa } : {}),
    ...(audio ? { audio } : {}),
    ...(translation ? { translation } : {}),
    translations,
    meanings,
    ...(frData?.example ? { example: frData.example } : {}),
    ...(frData?.exampleTranslation
      ? { exampleTranslation: frData.exampleTranslation }
      : {}),
    tags,
    forms,
    ...(level ? { level } : {}),
    ...(categories.length ? { categories } : {}),
    ...(synonyms.length ? { synonyms } : {}),
    ...(antonyms.length ? { antonyms } : {}),
    ...(etymology.length ? { etymology } : {}),
  }
}

export async function processJsonl(file, onRecord) {
  const input = createReadStream(file).pipe(createGunzip())
  const lines = createInterface({ input, crlfDelay: Infinity })
  let records = 0
  let skipped = 0

  for await (const line of lines) {
    if (!line.trim()) continue
    try {
      await onRecord(JSON.parse(line))
      records += 1
    } catch {
      skipped += 1
    }
  }

  return { records, skipped }
}

export async function generateDictionary({
  ptFile,
  frFile,
  outDir,
  chunkSize = DEFAULT_CHUNK_SIZE,
  maxEntriesPerLetter = DEFAULT_MAX_ENTRIES_PER_LETTER,
}) {
  const tmpDir = await mkdtemp(join(tmpdir(), 'phollin-dictionary-'))
  const letters = new Set()
  const batches = new Map()
  const slang = []
  const chunks = []
  const generatedAt = new Date().toISOString()
  let count = 0

  const addRecord = (edition) => async (record) => {
    if (record?.lang_code !== 'fr' || typeof record.word !== 'string') return
    const normalized = normalizeWord(record.word)
    const letter = /^[a-z]$/.test(normalized[0] ?? '') ? normalized[0] : '#'
    letters.add(letter)
    const batch = batches.get(letter) ?? []
    batch.push(JSON.stringify(compactRecord(edition, record)))
    batches.set(letter, batch)
    if (batch.length >= 1000) {
      await appendFile(join(tmpDir, `raw-${letter}.ndjson`), `${batch.join('\n')}\n`)
      batch.length = 0
    }
  }

  try {
    await processJsonl(ptFile, addRecord('pt'))
    await processJsonl(frFile, addRecord('fr'))
    for (const [letter, batch] of batches) {
      if (batch.length > 0) {
        await appendFile(join(tmpDir, `raw-${letter}.ndjson`), `${batch.join('\n')}\n`)
      }
    }
    batches.clear()

    await mkdir(outDir, { recursive: true })
    for (const file of await readdir(outDir)) {
      if (file.endsWith('.json')) await unlink(join(outDir, file))
    }

    const sortedLetters = [...letters].sort((left, right) => {
      if (left === '#') return 1
      if (right === '#') return -1
      return left.localeCompare(right)
    })

    for (const letter of sortedLetters) {
      const file = join(tmpDir, `raw-${letter}.ndjson`)
      const grouped = new Map()
      const lines = createInterface({
        input: createReadStream(file),
        crlfDelay: Infinity,
      })

      for await (const line of lines) {
        const record = JSON.parse(line)
        const key = `${record.word.trim()}|${mapPos(record.pos)}`
        const group = grouped.get(key) ?? []
        group.push(record)
        grouped.set(key, group)
      }

      const score = (entry) => (entry.level ? 2 : 0) + (entry.translations.length ? 1 : 0)
      const entries = [...grouped.values()]
        .map((records) => buildEntry(records))
        .filter((entry) => entry !== null)
        .sort(
          (left, right) =>
            score(right) - score(left) || left.normalized.localeCompare(right.normalized, 'fr'),
        )
        .slice(0, maxEntriesPerLetter)

      let part = 0
      for (let start = 0; start < entries.length; start += chunkSize) {
        const slice = entries.slice(start, start + chunkSize)
        part += 1
        const prefix = letter === '#' ? 'other' : letter
        const name = `${prefix}-${String(part).padStart(3, '0')}.json`
        const content = `${JSON.stringify(slice)}\n`
        await writeFile(join(outDir, name), content)
        chunks.push({
          file: name,
          count: slice.length,
          bytes: Buffer.byteLength(content),
          sha256: createHash('sha256').update(content).digest('hex'),
        })
      }

      count += entries.length
      for (const entry of entries) {
        if (entry.tags.some((tag) => tag === 'familiar' || tag === 'argot')) {
          slang.push(entry)
        }
      }
      await unlink(file)
    }

    const metadata = {
      generatedAt,
      source: 'Wiktionary via kaikki.org',
      license: 'CC BY-SA 4.0',
      letters: sortedLetters,
      count,
      slangCount: slang.length,
    }
    await writeFile(join(outDir, 'index.json'), `${JSON.stringify(metadata)}\n`)
    await writeFile(join(outDir, 'slang.json'), `${JSON.stringify(slang)}\n`)
    await writeFile(
      join(outDir, 'manifest.json'),
      `${JSON.stringify({ ...metadata, version: generatedAt, chunks })}\n`,
    )

    const files = await readdir(outDir)
    let bytes = 0
    for (const file of files) {
      bytes += (await stat(join(outDir, file))).size
    }

    return { count, slangCount: slang.length, letters: sortedLetters, chunks: chunks.length, bytes }
  } finally {
    await rm(tmpDir, { recursive: true, force: true })
  }
}

async function download(url, destination) {
  const response = await fetch(url)
  if (!response.ok || !response.body) {
    throw new Error(`Falha ao baixar ${url}: ${response.status}`)
  }
  await pipeline(Readable.fromWeb(response.body), createWriteStream(destination))
}

function option(args, name, fallback) {
  const index = args.indexOf(name)
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback
}

export async function main(argv = process.argv.slice(2)) {
  const cacheDir = resolve('.cache/dictionary')
  await mkdir(cacheDir, { recursive: true })
  const ptFile = option(argv, '--pt-file') ?? join(cacheDir, 'pt-extract.jsonl.gz')
  const frFile = option(argv, '--fr-file') ?? join(cacheDir, 'fr-extract.jsonl.gz')
  const outDir = resolve(option(argv, '--out') ?? 'public/data/dictionary')

  if (!option(argv, '--pt-file')) await download(PT_URL, ptFile)
  if (!option(argv, '--fr-file')) await download(FR_URL, frFile)

  const result = await generateDictionary({ ptFile, frFile, outDir })
  const levelIndex = await buildLevelsIndex(outDir)
  const sizeMb = (result.bytes / 1_000_000).toFixed(1)
  const report = [
    `Dicionário Wiktionary gerado: ${result.count} entradas, ${result.slangCount} gírias.`,
    `Índice de níveis: ${Object.keys(levelIndex.levels).length} entradas (${Object.entries(levelIndex.counts).map(([level, count]) => `${level}: ${count}`).join(', ')}).`,
    `Tamanho total: ${sizeMb} MB (limite do GitHub Pages: 1000 MB).`,
  ].join('\n')
  console.log(report)

  const summary = process.env.GITHUB_STEP_SUMMARY
  if (summary) await appendFile(summary, `### Dicionário Wiktionary\n\n${report}\n`)

  if (result.bytes > MAX_BYTES) {
    throw new Error(`Dados gerados (${sizeMb} MB) excedem o limite de 1000 MB.`)
  }
}

const invokedFile = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : ''
if (import.meta.url === invokedFile) {
  main().catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
}

export async function fixtureGz(content) {
  const dir = await mkdtemp(join(tmpdir(), 'phollin-'))
  const file = join(dir, 'fixture.jsonl.gz')
  await writeFile(file, gzipSync(content))
  return file
}

export async function readJson(file) {
  return JSON.parse(await readFile(file, 'utf8'))
}
