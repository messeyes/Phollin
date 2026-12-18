import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const outRoot = 'public/data/dictionary'
const langs = ['en', 'ja']

function normalize(word, language) {
  if (language === 'ja') {
    return Array.from(word.normalize('NFKC').toLocaleLowerCase('ja'))
      .map((char) => {
        const code = char.charCodeAt(0)
        return code >= 0x30a1 && code <= 0x30f6 ? String.fromCharCode(code - 0x60) : char
      })
      .join('')
      .replace(/[\s・ー]/g, '')
  }
  return word.normalize('NFKC').toLocaleLowerCase('en').trim()
}

function slug(word) {
  return normalize(word, 'en')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function buildEntry(language, level, row) {
  if (language === 'en') {
    const [word, partOfSpeech, glossaryEn, glossaryPt] = row
    return {
      id: `en:${slug(word)}:${partOfSpeech}`,
      language,
      word,
      normalized: normalize(word, language),
      partOfSpeech,
      translations: [],
      glossaryEn: [glossaryEn],
      glossaryPt: [glossaryPt],
      ptOrigin: 'automatica',
      meanings: [],
      tags: [],
      forms: [],
      level,
    }
  }
  const [word, reading, romanization, partOfSpeech, glossaryEn, glossaryPt] = row
  return {
    id: `ja:${word}:${partOfSpeech}`,
    language,
    word,
    reading,
    romanization,
    normalized: normalize(word, language),
    partOfSpeech,
    translations: [],
    glossaryEn: [glossaryEn],
    glossaryPt: [glossaryPt],
    ptOrigin: 'automatica',
    meanings: [],
    tags: [],
    forms: [],
    level,
  }
}

const source = 'Phollin — seed curado (glossários de referência baseados em Wiktionary/Kaikki)'
const license = 'CC BY-SA 4.0'

for (const language of langs) {
  const seed = JSON.parse(await readFile(`scripts/seeds/${language}.json`, 'utf8'))
  const dir = join(outRoot, language)
  await mkdir(dir, { recursive: true })

  const chunks = []
  const levels = {}
  const count = Object.values(seed).reduce((total, rows) => total + rows.length, 0)

  for (const [level, rows] of Object.entries(seed)) {
    const entries = rows.map((row) => buildEntry(language, level, row))
    for (const entry of entries) levels[entry.id] = level
    const body = JSON.stringify(entries)
    const file = `${language}-${level.toLowerCase()}.json`
    await writeFile(join(dir, file), body)
    chunks.push({
      file,
      count: entries.length,
      bytes: Buffer.byteLength(body),
      sha256: createHash('sha256').update(body).digest('hex'),
    })
  }

  await writeFile(join(dir, 'levels.json'), JSON.stringify(levels))
  await writeFile(join(dir, 'slang.json'), '[]')
  await writeFile(
    join(dir, 'manifest.json'),
    JSON.stringify({
      version: `seed-${new Date().toISOString().slice(0, 10)}`,
      source,
      license,
      count,
      slangCount: 0,
      chunks,
    }),
  )
  await writeFile(
    join(dir, 'index.json'),
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      source,
      license,
      letters: language === 'en' ? ['a','b','c','d','e','f','g','h','i','j','k','l','m','n','o','p','q','r','s','t','u','v','w','x','y','z','#'] : [],
      count,
      slangCount: 0,
    }),
  )
  const counts = Object.fromEntries(
    Object.entries(seed).map(([level, rows]) => [level, rows.length]),
  )
  console.log(language, count, counts)
}
