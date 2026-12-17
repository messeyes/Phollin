import type { VocabularyItem } from '../domain/vocabulary'
import a1 from './vocabulary/a1.json'
import a2 from './vocabulary/a2.json'

export const VOCABULARY = [...a1, ...a2] as VocabularyItem[]
