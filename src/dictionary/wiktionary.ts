import type { WiktionaryEntry, WiktionaryIndex } from '../domain/wiktionary'
import type { LanguageCode } from '../languages/config'

const shards = new Map<string, WiktionaryEntry[]>()
let indexPromise: Promise<WiktionaryIndex | null> | null = null

function dataUrl(file: string): string {
  return `${import.meta.env.BASE_URL}data/dictionary/${file}`
}

async function fetchJson<T>(file: string): Promise<T | null> {
  try {
    const response = await fetch(dataUrl(file))
    if (!response.ok) return null
    return (await response.json()) as T
  } catch {
    return null
  }
}

const ROMAJI: [string, string][] = [
  ['sha', 'しゃ'], ['shu', 'しゅ'], ['sho', 'しょ'], ['she', 'しぇ'],
  ['cha', 'ちゃ'], ['chu', 'ちゅ'], ['cho', 'ちょ'], ['che', 'ちぇ'],
  ['ja', 'じゃ'], ['ju', 'じゅ'], ['jo', 'じょ'], ['je', 'じぇ'],
  ['kya', 'きゃ'], ['kyu', 'きゅ'], ['kyo', 'きょ'],
  ['gya', 'ぎゃ'], ['gyu', 'ぎゅ'], ['gyo', 'ぎょ'],
  ['nya', 'にゃ'], ['nyu', 'にゅ'], ['nyo', 'にょ'],
  ['hya', 'ひゃ'], ['hyu', 'ひゅ'], ['hyo', 'ひょ'],
  ['bya', 'びゃ'], ['byu', 'びゅ'], ['byo', 'びょ'],
  ['pya', 'ぴゃ'], ['pyu', 'ぴゅ'], ['pyo', 'ぴょ'],
  ['mya', 'みゃ'], ['myu', 'みゅ'], ['myo', 'みょ'],
  ['rya', 'りゃ'], ['ryu', 'りゅ'], ['ryo', 'りょ'],
  ['tsu', 'つ'], ['shi', 'し'], ['chi', 'ち'], ['fu', 'ふ'], ['ji', 'じ'],
  ['ka', 'か'], ['ki', 'き'], ['ku', 'く'], ['ke', 'け'], ['ko', 'こ'],
  ['sa', 'さ'], ['su', 'す'], ['se', 'せ'], ['so', 'そ'],
  ['ta', 'た'], ['te', 'て'], ['to', 'と'], ['na', 'な'], ['ni', 'に'], ['nu', 'ぬ'], ['ne', 'ね'], ['no', 'の'],
  ['ha', 'は'], ['hi', 'ひ'], ['he', 'へ'], ['ho', 'ほ'],
  ['ma', 'ま'], ['mi', 'み'], ['mu', 'む'], ['me', 'め'], ['mo', 'も'],
  ['ya', 'や'], ['yu', 'ゆ'], ['yo', 'よ'],
  ['ra', 'ら'], ['ri', 'り'], ['ru', 'る'], ['re', 'れ'], ['ro', 'ろ'],
  ['wa', 'わ'], ['wo', 'を'], ['ga', 'が'], ['gi', 'ぎ'], ['gu', 'ぐ'], ['ge', 'げ'], ['go', 'ご'],
  ['za', 'ざ'], ['zu', 'ず'], ['ze', 'ぜ'], ['zo', 'ぞ'],
  ['da', 'だ'], ['de', 'で'], ['do', 'ど'], ['ba', 'ば'], ['bi', 'び'], ['bu', 'ぶ'], ['be', 'べ'], ['bo', 'ぼ'],
  ['pa', 'ぱ'], ['pi', 'ぴ'], ['pu', 'ぷ'], ['pe', 'ぺ'], ['po', 'ぽ'],
  ['a', 'あ'], ['i', 'い'], ['u', 'う'], ['e', 'え'], ['o', 'お'],
]

function katakanaToHiragana(value: string): string {
  return Array.from(value)
    .map((char) => {
      const code = char.charCodeAt(0)
      return code >= 0x30a1 && code <= 0x30f6 ? String.fromCharCode(code - 0x60) : char
    })
    .join('')
}

export function romajiToKana(value: string): string {
  const input = value.toLocaleLowerCase('en').replace(/[^a-z]/g, '')
  let output = ''
  let index = 0
  while (index < input.length) {
    const char = input[index]
    if (
      char === input[index + 1] &&
      /[bcdfghjklmnpqrstvwxyz]/.test(char) &&
      char !== 'n'
    ) {
      output += 'っ'
      index += 1
      continue
    }
    const found = ROMAJI.find(([romaji]) => input.startsWith(romaji, index))
    if (found) {
      output += found[1]
      index += found[0].length
    } else if (input[index] === 'n' && !/[aiueoy]/.test(input[index + 1] ?? '')) {
      output += 'ん'
      index += 1
    } else {
      index += 1
    }
  }
  if (input === 'n') return 'ん'
  return output
}

export function normalizeWiktionaryWord(value: string, language: LanguageCode = 'fr'): string {
  if (language === 'ja') {
    const normalized = value.normalize('NFKC').toLocaleLowerCase('ja')
    const input = /[a-z]/i.test(normalized) && !/[\u3040-\u30ff\u4e00-\u9fff]/.test(normalized)
      ? romajiToKana(normalized)
      : normalized
    return katakanaToHiragana(input)
      .replace(/[\s・ー]/g, '')
      .trim()
  }
  if (language === 'en') {
    return value.normalize('NFKC').toLocaleLowerCase('en').trim()
  }
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('fr')
    .trim()
}

export function loadWiktionaryIndex(): Promise<WiktionaryIndex | null> {
  indexPromise ??= fetchJson<WiktionaryIndex>('index.json')
  return indexPromise
}

async function loadShard(letter: string): Promise<WiktionaryEntry[]> {
  const cached = shards.get(letter)
  if (cached) return cached

  const entries = (await fetchJson<WiktionaryEntry[]>(`${letter}.json`)) ?? []
  shards.set(letter, entries)
  return entries
}

function matches(entry: WiktionaryEntry, query: string): 'start' | 'contains' | null {
  const values = [entry.normalized, ...entry.forms.map((form) => normalizeWiktionaryWord(form))]
  if (values.some((value) => value.startsWith(query))) return 'start'
  if (values.some((value) => value.includes(query))) return 'contains'
  return null
}

export async function searchWiktionary(
  query: string,
  limit = 20,
): Promise<WiktionaryEntry[]> {
  const normalized = normalizeWiktionaryWord(query)
  if (!normalized) return []

  const index = await loadWiktionaryIndex()
  if (!index) return []

  const letter = /^[a-z]$/.test(normalized[0] ?? '') ? normalized[0] : '#'
  if (!index.letters.includes(letter)) return []

  const entries = await loadShard(letter)
  const ranked = entries
    .map((entry) => ({ entry, match: matches(entry, normalized) }))
    .filter((item): item is { entry: WiktionaryEntry; match: 'start' | 'contains' } =>
      item.match !== null,
    )
    .sort((left, right) => {
      if (left.match !== right.match) return left.match === 'start' ? -1 : 1
      const leftLength = left.entry.normalized.length
      const rightLength = right.entry.normalized.length
      if (leftLength !== rightLength) return leftLength - rightLength
      return left.entry.normalized.localeCompare(right.entry.normalized, 'fr')
    })

  return ranked.slice(0, limit).map((item) => item.entry)
}

export async function suggestWiktionary(query: string, limit = 8): Promise<string[]> {
  const results = await searchWiktionary(query, limit * 2)
  const words = [...new Set(results.map((entry) => entry.word))]
  return words.slice(0, limit)
}

export async function loadWiktionarySlang(): Promise<WiktionaryEntry[]> {
  return (await fetchJson<WiktionaryEntry[]>('slang.json')) ?? []
}
