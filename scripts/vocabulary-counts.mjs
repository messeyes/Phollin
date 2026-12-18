import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const LEVELS_BY_LANGUAGE = {
  fr: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
  en: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
  ja: ['N5', 'N4', 'N3', 'N2', 'N1'],
}

const argLanguage = process.argv.indexOf('--lang')
const language =
  argLanguage >= 0 && process.argv[argLanguage + 1]
    ? process.argv[argLanguage + 1]
    : 'fr'
const levels = LEVELS_BY_LANGUAGE[language]
if (!levels) throw new Error(`idioma desconhecido: ${language}`)
const dir = new URL(`../public/data/dictionary/${language}/`, import.meta.url)

async function readJson(file) {
  return JSON.parse(await readFile(join(fileURLToPath(dir), file), 'utf8'))
}

const manifest = await readJson('manifest.json')
const levelIndex = await readJson('levels.json')
const table = Object.fromEntries(
  levels.map((level) => [
    level,
    { entradas: 0, com_pt: 0, pt_humano: 0, pt_auto: 0, sem_pt: 0, estudo_pt: 0, sem_en: 0, estudo_en: 0 },
  ]),
)
let total = 0
let unlevelled = 0
const ids = new Set()
const clean = (values) =>
  (Array.isArray(values) ? values : []).filter(
    (value) => typeof value === 'string' && value.trim() !== '',
  )
const ptGlosses = (entry) => {
  if (clean(entry.glossaryPt).length > 0) return clean(entry.glossaryPt)
  if (language !== 'fr') return []
  if (clean(entry.translations).length > 0) return clean(entry.translations)
  return typeof entry.translation === 'string' && entry.translation.trim() !== ''
    ? [entry.translation]
    : []
}
const enGlosses = (entry) => clean(entry.glossaryEn)
const articleFor = (entry) => {
  const gender = entry.gender === 'masculine' || entry.gender === 'feminine' ? entry.gender : null
  if (entry.partOfSpeech !== 'NOUN' || !gender) return ''
  const first = entry.word.trim().charAt(0).toLocaleLowerCase('fr')
  if (/[aeiouyàâäéèêëîïôöùûüh]/.test(first)) return "l'"
  return gender === 'feminine' ? 'la ' : 'le '
}
const surface = (entry) => `${articleFor(entry)}${entry.word}`.toLocaleLowerCase(language)
const seenPt = Object.fromEntries(levels.map((level) => [level, new Set()]))
const seenEn = Object.fromEntries(levels.map((level) => [level, new Set()]))

for (const chunk of manifest.chunks) {
  const entries = await readJson(chunk.file)
  total += entries.length
  for (const entry of entries) {
    ids.add(entry.id)
    const level = levelIndex[entry.id] ?? entry.level
    if (!level || !(level in table)) {
      unlevelled += 1
      continue
    }
    const row = table[level]
    row.entradas += 1
    const pt = ptGlosses(entry)
    if (pt.length > 0) {
      row.com_pt += 1
      if (entry.ptOrigin === 'humana') row.pt_humano += 1
      else if (entry.ptOrigin === 'automatica') row.pt_auto += 1
      const key = surface(entry)
      if (!seenPt[level].has(key)) {
        seenPt[level].add(key)
        row.estudo_pt += 1
      }
    } else {
      row.sem_pt += 1
    }
    const en = enGlosses(entry)
    if (en.length > 0) {
      const key = `${entry.word}`.toLocaleLowerCase(language)
      if (!seenEn[level].has(key)) {
        seenEn[level].add(key)
        row.estudo_en += 1
      }
    } else {
      row.sem_en += 1
    }
  }
}

const problems = []
for (const id of Object.keys(levelIndex)) {
  if (!ids.has(id)) problems.push(`id do índice sem entrada no dicionário: ${id}`)
}

console.log(`Idioma: ${language}`)
console.table(table)
console.log({ sem_nivel: unlevelled, total })
console.log(problems.length ? problems.join('\n') : 'sem problemas')
if (problems.length) process.exitCode = 1
