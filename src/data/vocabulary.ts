import type { VocabularyItem } from '../domain/vocabulary'
import a1 from './vocabulary/a1.json'
import a2 from './vocabulary/a2.json'
import b1 from './vocabulary/b1.json'
import b2 from './vocabulary/b2.json'

export const VOCABULARY = [...a1, ...a2, ...b1, ...b2] as VocabularyItem[]
