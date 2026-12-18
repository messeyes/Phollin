import { readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const LEVELS = new Set(['A1', 'A2', 'B1', 'B2', 'C1', 'C2'])

export async function loadCefrSeed(seedFile = new URL('./cefr-levels.json', import.meta.url)) {
  const raw = JSON.parse(await readFile(seedFile, 'utf8'))
  const seed = new Map()
  for (const [word, level] of Object.entries(raw)) {
    if (typeof word === 'string' && LEVELS.has(level)) {
      seed.set(word.trim().toLocaleLowerCase('fr'), level)
    }
  }
  return seed
}

export async function buildLevelsIndex(outDir, seed) {
  const resolvedSeed = seed ?? (await loadCefrSeed())
  const manifest = JSON.parse(await readFile(join(outDir, 'manifest.json'), 'utf8'))
  const levels = {}
  const counts = { A1: 0, A2: 0, B1: 0, B2: 0, C1: 0, C2: 0 }

  for (const chunk of manifest.chunks) {
    const entries = JSON.parse(await readFile(join(outDir, chunk.file), 'utf8'))
    for (const entry of entries) {
      if (typeof entry?.word !== 'string' || typeof entry?.id !== 'string') continue
      const level = resolvedSeed.get(entry.word.trim().toLocaleLowerCase('fr'))
      if (!level) continue
      levels[entry.id] = level
      counts[level] += 1
    }
  }

  await writeFile(join(outDir, 'levels.json'), `${JSON.stringify(levels)}\n`)
  return { levels, counts }
}

export async function main(argv = process.argv.slice(2)) {
  const outDir = resolve(argv[0] ?? 'public/data/dictionary')
  const result = await buildLevelsIndex(outDir)
  console.table(result.counts)
  console.log(`Níveis atribuídos: ${Object.keys(result.levels).length} entradas.`)
}

const invokedFile = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : ''
if (import.meta.url === invokedFile) {
  main().catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
}
