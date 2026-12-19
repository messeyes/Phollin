import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'
import { PhollinDatabase } from './db'
import type { VocabularyItem } from '../../domain/vocabulary'

const oldId = 'wikt:cafe:NOUN'
const newId = 'wikt:café:NOUN'

const word: VocabularyItem = {
  id: oldId,
  language: 'fr',
  lemma: 'café',
  partOfSpeech: 'NOUN',
  translations: ['café'],
  register: 'neutral',
  level: 'PERSONAL',
  theme: 'personalizado',
  source: 'wiktionary',
}

const names: string[] = []

afterEach(async () => {
  for (const name of names.splice(0)) await Dexie.delete(name)
})

describe('migração do dicionário', () => {
  it('preserva favoritos, progresso, eventos e baralhos ao corrigir ids com acento', async () => {
    const name = `phollin-migration-${Date.now()}-${Math.random()}`
    names.push(name)
    const old = new Dexie(name)
    old.version(8).stores({
      progress: 'id, nextReview, introducedOn',
      customWords: 'id, level, theme',
      favorites: 'id',
      settings: 'key',
      studyDays: 'date',
      decks: 'id, kind',
      reviewEvents: '++id, wordId, at',
      listeningResources: 'id, kind',
      dictionaryEntries: 'id, normalized, *searchKeys, level',
      dictionaryIndex: 'key, [key+entryId]',
      dictionaryMeta: 'key',
    })
    await old.open()
    await old.table('customWords').put(word)
    await old.table('favorites').put({ id: oldId })
    await old.table('progress').put({ id: oldId, ease: 2.5, interval: 3, repetitions: 2 })
    await old.table('reviewEvents').put({ wordId: oldId, rating: 'good', at: '2026-01-01' })
    await old.table('decks').put({
      id: 'personal:vocabulario',
      name: 'Vocabulário pessoal',
      description: '',
      kind: 'personal',
      wordIds: [oldId],
    })
    await old.table('dictionaryIndex').put({ key: 'cafe', entryId: oldId })
    old.close()

    const upgraded = new PhollinDatabase(name)
    await upgraded.open()

    expect(await upgraded.customWords.get(oldId)).toBeUndefined()
    expect(await upgraded.customWords.get(newId)).toMatchObject({ id: newId, lemma: 'café' })
    expect(await upgraded.favorites.get(oldId)).toBeUndefined()
    expect(await upgraded.favorites.get(newId)).toEqual({ id: newId })
    expect(await upgraded.progress.get(oldId)).toBeUndefined()
    expect(await upgraded.progress.get(newId)).toMatchObject({ id: newId, repetitions: 2 })
    expect(await upgraded.reviewEvents.toArray()).toEqual([
      expect.objectContaining({ wordId: newId }),
    ])
    expect((await upgraded.decks.get('personal:vocabulario'))?.wordIds).toEqual([newId])
    expect(await upgraded.dictionaryIndex.count()).toBe(0)
    upgraded.close()
  })
})


describe('migração de resultados de quiz', () => {
  it('adiciona a tabela de sessões sem perder o histórico existente', async () => {
    const name = `phollin-quiz-migration-${Date.now()}-${Math.random()}`
    names.push(name)
    const old = new Dexie(name)
    old.version(10).stores({
      progress: 'id, nextReview, introducedOn',
      customWords: 'id, level, theme',
      favorites: 'id',
      settings: 'key',
      studyDays: 'date',
      decks: 'id, kind',
      reviewEvents: '++id, wordId, at',
      listeningResources: 'id, kind',
      slangEntries: 'id',
      dictionaryEntries: 'id, normalized, *searchKeys, level',
      dictionaryStageEntries: 'id, normalized, *searchKeys, level',
      dictionaryIndex: 'key, [key+entryId]',
      dictionaryMeta: 'key',
    })
    await old.open()
    await old.table('settings').put({ key: 'dailyGoal', value: 30 })
    await old.table('reviewEvents').put({
      wordId: 'fr:maison:NOUN',
      rating: 'good',
      at: '2026-12-14T10:00:00.000Z',
    })
    old.close()

    const upgraded = new PhollinDatabase(name)
    await upgraded.open()

    expect(await upgraded.settings.get('dailyGoal')).toEqual({ key: 'dailyGoal', value: 30 })
    expect(await upgraded.reviewEvents.count()).toBe(1)
    await upgraded.quizSessions.add({
      at: '2026-12-14T10:05:00.000Z',
      language: 'fr',
      level: 'A1',
      mode: 'quiz',
      correct: 4,
      wrong: 1,
    })
    expect(await upgraded.quizSessions.count()).toBe(1)
    upgraded.close()
  })
})
