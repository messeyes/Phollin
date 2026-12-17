import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const LEVELS = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2']
const dir = new URL('../src/data/vocabulary/', import.meta.url)

const data = {}
for (const level of LEVELS) {
  data[level] = JSON.parse(await readFile(fileURLToPath(new URL(`${level}.json`, dir)), 'utf8'))
}

const seen = new Map()
const problems = []
for (const level of LEVELS) {
  for (const word of data[level]) {
    if (word.level !== level.toUpperCase()) problems.push(`nível errado: ${word.id} (${word.level})`)
    if (!word.translations?.length || !word.example || !word.exampleTranslation || !word.theme || !word.register) {
      problems.push(`campos incompletos: ${word.id}`)
    }
    if (word.partOfSpeech === 'NOUN' && (!word.article || !word.gender)) problems.push(`substantivo sem artigo/gênero: ${word.id}`)
    const key = word.lemma.toLowerCase()
    if (seen.has(key)) problems.push(`lema duplicado: "${word.lemma}" em ${seen.get(key)} e ${level}`)
    seen.set(key, level)
  }
  const ids = data[level].map((word) => word.id)
  if (new Set(ids).size !== ids.length) problems.push(`${level}: ids duplicados dentro do arquivo`)
}

console.table(Object.fromEntries(LEVELS.map((level) => [level, { palavras: data[level].length }])))
console.log('total:', LEVELS.reduce((sum, level) => sum + data[level].length, 0))
console.log(problems.length ? problems.join('\n') : 'sem problemas')
if (problems.length) process.exitCode = 1
