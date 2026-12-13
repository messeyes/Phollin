import type { VocabularyItem } from '../domain/vocabulary'

export interface TextAnalysis {
  known: string[]
  unknown: string[]
  ignoredCount: number
}

const COMMON_WORDS = new Set([
  'le',
  'la',
  'les',
  'l',
  'un',
  'une',
  'des',
  'du',
  'de',
  'd',
  'au',
  'aux',
  'a',
  'et',
  'ou',
  'mais',
  'donc',
  'or',
  'ni',
  'car',
  'que',
  'qu',
  'qui',
  'quoi',
  'dont',
  'ce',
  'c',
  'cet',
  'cette',
  'ces',
  'mon',
  'ma',
  'mes',
  'ton',
  'ta',
  'tes',
  'son',
  'sa',
  'ses',
  'notre',
  'nos',
  'votre',
  'vos',
  'leur',
  'leurs',
  'je',
  'j',
  'tu',
  'il',
  'elle',
  'on',
  'nous',
  'vous',
  'ils',
  'elles',
  'me',
  'm',
  'te',
  't',
  'se',
  's',
  'lui',
  'y',
  'en',
  'ne',
  'n',
  'pas',
  'plus',
  'tres',
  'si',
  'comme',
  'quand',
  'pour',
  'dans',
  'avec',
  'sur',
  'sous',
  'entre',
  'chez',
  'sans',
  'vers',
  'est',
  'sont',
  'etait',
  'etaient',
  'ete',
  'suis',
  'es',
  'sommes',
  'etes',
  'ai',
  'as',
  'avons',
  'avez',
  'ont',
  'avais',
  'avait',
  'avions',
  'aviez',
  'avaient',
  'aurai',
  'auras',
  'aura',
  'aurons',
  'aurez',
  'auront',
  'fut',
  'sera',
  'seront',
  'serait',
  'seraient',
])

const ELISION = /^(l|d|j|m|n|s|t|c|qu)'(.+)$/

export function normalizeKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

function wordsOf(text: string): string[] {
  return text.toLowerCase().replaceAll('’', "'").match(/\p{L}+(?:'\p{L}+)*/gu) ?? []
}

export function analyzeFrenchText(
  text: string,
  vocabulary: readonly VocabularyItem[],
): TextAnalysis {
  const knownByKey = new Map<string, string>()
  for (const item of vocabulary) {
    const key = normalizeKey(item.lemma)
    if (!knownByKey.has(key)) knownByKey.set(key, item.lemma)
  }

  const known: string[] = []
  const knownKeys = new Set<string>()
  const unknown: string[] = []
  const unknownKeys = new Set<string>()
  let ignoredCount = 0

  for (const word of wordsOf(text)) {
    const elision = ELISION.exec(word)
    const candidate = elision ? elision[2] : word
    const key = normalizeKey(candidate)

    if (knownByKey.has(key)) {
      if (!knownKeys.has(key)) {
        knownKeys.add(key)
        known.push(knownByKey.get(key) ?? candidate)
      }
      continue
    }

    if (COMMON_WORDS.has(key)) {
      ignoredCount += 1
      continue
    }

    if (!unknownKeys.has(key)) {
      unknownKeys.add(key)
      unknown.push(candidate)
    }
  }

  return { known, unknown, ignoredCount }
}
