import type { VocabularyItem } from '../domain/vocabulary'
import a1 from './vocabulary/a1.json'
import a2 from './vocabulary/a2.json'
import b1 from './vocabulary/b1.json'
import b2 from './vocabulary/b2.json'
import c1 from './vocabulary/c1.json'
import c2 from './vocabulary/c2.json'

export const VOCABULARY = [...a1, ...a2, ...b1, ...b2, ...c1, ...c2] as VocabularyItem[]
