import { readdir, readFile, stat } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = process.env.PHOLLIN_ARCH_ROOT
  ? resolve(process.env.PHOLLIN_ARCH_ROOT)
  : resolve(dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = join(root, 'src')

const layers = ['domain', 'application', 'infrastructure', 'presentation', 'app']
const forbidden = {
  domain: ['application', 'infrastructure', 'presentation', 'app'],
  application: ['infrastructure', 'presentation', 'app'],
}
const forbiddenPackages = new Set([
  'react',
  'react-dom',
  'react-router-dom',
  'dexie',
  'lucide-react',
])
const importPattern = /(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) files.push(...(await walk(full)))
    else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full)
  }
  return files
}

async function exists(path) {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}

async function resolveImport(fromFile, specifier) {
  if (!specifier.startsWith('.')) return null
  const base = resolve(dirname(fromFile), specifier)
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')]) {
    if (await exists(candidate)) return candidate
  }
  return base
}

function layerOf(path) {
  const rel = relative(srcDir, path)
  return rel.split(/[\\/]/)[0]
}

function isTestFile(path) {
  return /\.test\.tsx?$/.test(path)
}

const violations = []
const allFiles = await walk(srcDir)
for (const file of allFiles) {
  const layer = layerOf(file)
  if (!layers.includes(layer) || !forbidden[layer] || isTestFile(file)) continue
  const text = await readFile(file, 'utf8')
  for (const match of text.matchAll(importPattern)) {
    const specifier = match[1]
    const rel = relative(root, file)
    if (!specifier.startsWith('.')) {
      if (forbiddenPackages.has(specifier)) {
        violations.push(`${rel}: camada ${layer} importa pacote externo proibido '${specifier}'`)
      }
      continue
    }
    const target = await resolveImport(file, specifier)
    if (!target) continue
    const targetLayer = layerOf(target)
    if (forbidden[layer].includes(targetLayer)) {
      violations.push(`${rel}: camada ${layer} importa ${targetLayer} via '${specifier}'`)
    }
  }
}

if (violations.length > 0) {
  console.error('Violações de dependência entre camadas:')
  for (const violation of violations) console.error(`- ${violation}`)
  process.exit(1)
}

console.log('Arquitetura: dependências entre camadas OK.')
