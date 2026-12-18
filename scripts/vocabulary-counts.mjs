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
const counts = Object.fromEntries(LEVELS.map((level) => [level, 0]))
let total = 0
const ids = new Set()

for (const chunk of manifest.chunks) {
  const entries = await readJson(chunk.file)
  total += entries.length
  for (const entry of entries) {
    ids.add(entry.id)
    const level = levels[entry.id] ?? entry.level
    if (level && level in counts) counts[level] += 1
  }
}

const unlevelled = total - Object.values(counts).reduce((sum, count) => sum + count, 0)
const problems = []
for (const id of Object.keys(levels)) {
  if (!ids.has(id)) problems.push(`id do índice sem entrada no dicionário: ${id}`)
}

console.table({ ...counts, SEM_NIVEL: unlevelled, TOTAL: total })
console.log('total:', total)
console.log(problems.length ? problems.join('\n') : 'sem problemas')
if (problems.length) process.exitCode = 1
