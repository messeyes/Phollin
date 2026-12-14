import { appendFile, mkdir, mkdtemp, readdir, readFile, rm, stat, unlink, writeFile } from 'node:fs/promises'
import { createReadStream, createWriteStream } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { pathToFileURL } from 'node:url'
import { createGunzip, gzipSync } from 'node:zlib'

const PT_URL = 'https://kaikki.org/dictionary/downloads/pt/pt-extract.jsonl.gz'
const FR_URL = 'https://kaikki.org/dictionary/downloads/fr/fr-extract.jsonl.gz'
const MAX_MEANINGS = 5
const MAX_BYTES = 1_000_000_000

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

export function compactRecord(edition, record) {
  return {
    edition,
    word: record.word,
    pos: record.pos,
    tags: stringList(record.tags),
    translations:
      edition === 'pt'
        ? (record.translations ?? [])
            .filter((item) => item?.lang === 'pt' && typeof item.word === 'string')
            .map((item) => ({ lang: 'pt', word: item.word }))
        : [],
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
      .map((sound) => (typeof sound?.ipa === 'string' ? { ipa: sound.ipa } : null))
      .filter(Boolean),
    forms: (record.forms ?? [])
      .map((form) => ({
        form: typeof form?.form === 'string' ? form.form.trim() : '',
        tags: stringList(form.tags),
      }))
      .filter((form) => form.form),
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

export function extractTranslation(record) {
  const found = (record.translations ?? []).find(
    (item) => item?.lang === 'pt' && typeof item.word === 'string' && item.word.trim(),
  )
  return found?.word.trim() || undefined
}

export function extractFrenchData(record) {
  const meanings = []
  let example
  let exampleTranslation

  for (const sense of record.senses ?? []) {
    for (const gloss of sense.glosses ?? []) {
      if (typeof gloss === 'string' && gloss.trim()) meanings.push(gloss.trim())
    }
    if (!example) {
      for (const item of sense.examples ?? []) {
        if (typeof item?.text === 'string' && item.text.trim()) {
          example = item.text.trim()
          exampleTranslation =
            typeof item.translation === 'string' ? item.translation.trim() : undefined
          break
        }
      }
    }
  }

  const ipa = (record.sounds ?? []).find((sound) => typeof sound?.ipa === 'string')?.ipa
  const tags = allTags(record)
  const gender = tags.find((tag) => tag === 'masculine' || tag === 'feminine')
  const forms = (record.forms ?? [])
    .map((form) => (typeof form?.form === 'string' ? form.form.trim() : ''))
    .filter(Boolean)

  return {
    meanings: [...new Set(meanings)].slice(0, MAX_MEANINGS),
    example,
    exampleTranslation: exampleTranslation || undefined,
    ipa: ipa || undefined,
    gender,
    tags,
    forms: [...new Set(forms)],
  }
}

export function buildEntry(records) {
  const french = records.find((record) => record.edition === 'fr')
  const portuguese = records.find((record) => record.edition === 'pt')
  const source = french ?? portuguese
  if (!source) return null

  const frData = french ? extractFrenchData(french) : null
  const ptData = portuguese ? extractFrenchData(portuguese) : null
  const translation = portuguese ? extractTranslation(portuguese) : undefined
  const meanings = frData?.meanings.length ? frData.meanings : (ptData?.meanings ?? [])

  if (!translation && meanings.length === 0) return null

  const word = (source.word ?? '').trim()
  if (!word) return null

  const tags = [...new Set([...(frData?.tags ?? []), ...(ptData?.tags ?? [])])]
  const forms = [...new Set([...(frData?.forms ?? []), ...(ptData?.forms ?? [])])]
  const ipa = frData?.ipa ?? ptData?.ipa
  const gender = frData?.gender ?? ptData?.gender

  return {
    word,
    normalized: normalizeWord(word),
    partOfSpeech: mapPos(source.pos),
    ...(gender ? { gender } : {}),
    ...(ipa ? { ipa } : {}),
    ...(translation ? { translation } : {}),
    ...(frData?.meanings.length ? { definition: frData.meanings[0] } : {}),
    meanings,
    ...(frData?.example ? { example: frData.example } : {}),
    ...(frData?.exampleTranslation
      ? { exampleTranslation: frData.exampleTranslation }
      : {}),
    tags,
    forms,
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

export async function generateDictionary({ ptFile, frFile, outDir }) {
  const tmpDir = await mkdtemp(join(tmpdir(), 'phollin-dictionary-'))
  const letters = new Set()
  const batches = new Map()
  const slang = []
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
        const key = `${normalizeWord(record.word)}|${mapPos(record.pos)}`
        const group = grouped.get(key) ?? []
        group.push(record)
        grouped.set(key, group)
      }

      const entries = [...grouped.values()]
        .map((records) => buildEntry(records))
        .filter((entry) => entry !== null)
        .sort((left, right) => left.normalized.localeCompare(right.normalized, 'fr'))

      await writeFile(join(outDir, `${letter}.json`), `${JSON.stringify(entries)}\n`)
      count += entries.length
      for (const entry of entries) {
        if (entry.tags.some((tag) => tag === 'familiar' || tag === 'argot')) {
          slang.push(entry)
        }
      }
      await unlink(file)
    }

    await writeFile(
      join(outDir, 'index.json'),
      `${JSON.stringify({
        generatedAt: new Date().toISOString(),
        source: 'Wiktionary via kaikki.org',
        license: 'CC BY-SA 4.0',
        letters: sortedLetters,
        count,
        slangCount: slang.length,
      })}\n`,
    )
    await writeFile(join(outDir, 'slang.json'), `${JSON.stringify(slang)}\n`)

    const files = await readdir(outDir)
    let bytes = 0
    for (const file of files) {
      bytes += (await stat(join(outDir, file))).size
    }

    return { count, slangCount: slang.length, letters: sortedLetters, bytes }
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
  const sizeMb = (result.bytes / 1_000_000).toFixed(1)
  const report = [
    `Dicionário Wiktionary gerado: ${result.count} entradas, ${result.slangCount} gírias.`,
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
