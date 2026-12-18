import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
const dir = new URL('../public/data/dictionary/', import.meta.url)

async function readJson(file) {
  return JSON.parse(await readFile(join(fileURLToPath(dir), file), "utf8"))
}

const manifest = await readJson('manifest.json')
const levels = await readJson('levels.json')
const table = Object.fromEntries(
  LEVELS.map((level) => [level, { entradas: 0, com_pt: 0, sem_pt: 0, estudo: 0 }]),
)
let total = 0
let unlevelled = 0
const ids = new Set()
const hasPt = (entry) =>
  (Array.isArray(entry.translations) &&
    entry.translations.some((value) => typeof value === 'string' && value.trim())) ||
  (typeof entry.translation === 'string' && entry.translation.trim() !== '')
const articleFor = (entry) => {
  const gender = entry.gender === 'masculine' || entry.gender === 'feminine' ? entry.gender : null
  if (entry.partOfSpeech !== 'NOUN' || !gender) return ''
  const first = entry.word.trim().charAt(0).toLocaleLowerCase('fr')
  if (/[aeiouyàâäéèêëîïôöùûüh]/.test(first)) return "l'"
  return gender === 'feminine' ? 'la ' : 'le '
}
const surface = (entry) => `${articleFor(entry)}${entry.word}`.toLocaleLowerCase('fr')
const seenSurfaces = Object.fromEntries(LEVELS.map((level) => [level, new Set()]))

for (const chunk of manifest.chunks) {
  const entries = await readJson(chunk.file)
  total += entries.length
  for (const entry of entries) {
    ids.add(entry.id)
    const level = levels[entry.id] ?? entry.level
    if (!level || !(level in table)) {
      unlevelled += 1
      continue
    }
    table[level].entradas += 1
    if (hasPt(entry)) {
      table[level].com_pt += 1
      const key = surface(entry)
      if (!seenSurfaces[level].has(key)) {
        seenSurfaces[level].add(key)
        table[level].estudo += 1
      }
    } else {
      table[level].sem_pt += 1
    }
  }
}

const problems = []
for (const id of Object.keys(levels)) {
  if (!ids.has(id)) problems.push(`id do índice sem entrada no dicionário: ${id}`)
}

console.table(table)
console.log({ sem_nivel: unlevelled, total })
console.log(problems.length ? problems.join('\n') : 'sem problemas')
if (problems.length) process.exitCode = 1
