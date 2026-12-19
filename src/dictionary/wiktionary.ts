import type { LanguageCode } from '../domain/language/config'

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

function romajiToKana(value: string): string {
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
