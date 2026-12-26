import kanaData from './kana.json'

export const KANA_SCRIPTS = ['hiragana', 'katakana'] as const
export type KanaScript = (typeof KANA_SCRIPTS)[number]
export type KanaType = 'basic' | 'dakuten' | 'combo'
export type KanaQuizDirection = 'kana-to-romaji' | 'romaji-to-kana'

export interface KanaItem {
  kana: string
  romaji: string
  group: string
  type: KanaType
}

export interface KanaLesson {
  id: string
  type: KanaType
  groups: string[]
}

export interface KanaQuestion {
  item: KanaItem
  script: KanaScript
  direction: KanaQuizDirection
  options: string[]
  correctIndex: number
}

interface KanaData {
  version: number
  scripts: Record<KanaScript, KanaItem[]>
}

const data = kanaData as KanaData

export const KANA_TYPE_COUNTS: Record<KanaType, number> = {
  basic: 46,
  dakuten: 25,
  combo: 33,
}

export const KANA_LESSONS: KanaLesson[] = [
  { id: 'a', type: 'basic', groups: ['a'] },
  { id: 'k', type: 'basic', groups: ['k'] },
  { id: 's', type: 'basic', groups: ['s'] },
  { id: 't', type: 'basic', groups: ['t'] },
  { id: 'n', type: 'basic', groups: ['n'] },
  { id: 'h', type: 'basic', groups: ['h'] },
  { id: 'm', type: 'basic', groups: ['m'] },
  { id: 'y', type: 'basic', groups: ['y'] },
  { id: 'r', type: 'basic', groups: ['r'] },
  { id: 'w', type: 'basic', groups: ['w'] },
  { id: 'n-final', type: 'basic', groups: ['n-final'] },
  { id: 'dakuten-g', type: 'dakuten', groups: ['g'] },
  { id: 'dakuten-z', type: 'dakuten', groups: ['z'] },
  { id: 'dakuten-d', type: 'dakuten', groups: ['d'] },
  { id: 'dakuten-b', type: 'dakuten', groups: ['b'] },
  { id: 'dakuten-p', type: 'dakuten', groups: ['p'] },
  { id: 'combo-1', type: 'combo', groups: ['kya', 'sha', 'cha'] },
  { id: 'combo-2', type: 'combo', groups: ['nya', 'hya', 'mya'] },
  { id: 'combo-3', type: 'combo', groups: ['rya', 'gya', 'ja'] },
  { id: 'combo-4', type: 'combo', groups: ['bya', 'pya'] },
]

export const KANA_SIMILAR_PAIRS: Record<KanaScript, [string, string][]> = {
  hiragana: [
    ['ぬ', 'め'],
    ['ね', 'れ'],
    ['わ', 'ね'],
    ['る', 'ろ'],
    ['さ', 'ち'],
    ['は', 'ほ'],
    ['い', 'り'],
    ['こ', 'に'],
  ],
  katakana: [
    ['シ', 'ツ'],
    ['ソ', 'ン'],
    ['ク', 'タ'],
    ['ウ', 'ワ'],
    ['ノ', 'ソ'],
    ['メ', 'ヌ'],
    ['コ', 'ユ'],
    ['チ', 'テ'],
  ],
}

function buildPairLookup(pairs: readonly [string, string][]): Map<string, string> {
  const map = new Map<string, string>()
  for (const [a, b] of pairs) {
    if (!map.has(a)) map.set(a, b)
    if (!map.has(b)) map.set(b, a)
  }
  return map
}

const PAIR_LOOKUP: Record<KanaScript, Map<string, string>> = {
  hiragana: buildPairLookup(KANA_SIMILAR_PAIRS.hiragana),
  katakana: buildPairLookup(KANA_SIMILAR_PAIRS.katakana),
}

export function getKanaItems(script: KanaScript): KanaItem[] {
  return data.scripts[script]
}

export function getKanaLesson(script: KanaScript, lessonId: string): KanaLesson | undefined {
  if (!KANA_SCRIPTS.includes(script)) return undefined
  return KANA_LESSONS.find((lesson) => lesson.id === lessonId)
}

export function getLessonItems(script: KanaScript, lessonId: string): KanaItem[] {
  const lesson = getKanaLesson(script, lessonId)
  if (!lesson) return []
  const groups = new Set(lesson.groups)
  return getKanaItems(script).filter((item) => groups.has(item.group))
}

function shuffle<T>(values: readonly T[], random: () => number): T[] {
  const result = [...values]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

function optionText(item: KanaItem, direction: KanaQuizDirection): string {
  return direction === 'kana-to-romaji' ? item.romaji : item.kana
}

export function buildKanaQuestion(
  item: KanaItem,
  script: KanaScript,
  direction: KanaQuizDirection,
  random: () => number = Math.random,
): KanaQuestion {
  const items = getKanaItems(script)
  const answer = optionText(item, direction)
  const seen = new Set([answer])
  const distractors: string[] = []

  const addCandidate = (candidate: KanaItem) => {
    if (distractors.length >= 3) return
    if (candidate.kana === item.kana || candidate.romaji === item.romaji) return
    const text = optionText(candidate, direction)
    if (!text || seen.has(text)) return
    seen.add(text)
    distractors.push(text)
  }

  const partner = PAIR_LOOKUP[script].get(item.kana)
  if (partner) {
    const partnerItem = items.find((entry) => entry.kana === partner)
    if (partnerItem) addCandidate(partnerItem)
  }

  const sameGroup = shuffle(
    items.filter((entry) => entry.group === item.group),
    random,
  )
  for (const candidate of sameGroup) addCandidate(candidate)

  if (distractors.length < 3) {
    const partnerItems = shuffle(
      items.filter((entry) => entry.type === item.type),
      random,
    )
    for (const candidate of partnerItems) addCandidate(candidate)
  }

  if (distractors.length < 3) {
    for (const candidate of shuffle(items, random)) addCandidate(candidate)
  }

  const options = shuffle([answer, ...distractors], random)
  return {
    item,
    script,
    direction,
    options,
    correctIndex: options.indexOf(answer),
  }
}
