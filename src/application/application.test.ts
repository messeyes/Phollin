import { describe, expect, it } from 'vitest'
import type { AppPorts } from './ports'
import { createApplication } from './application'
import type { DictionaryInstallState, DictionaryInstallStatus } from '../domain/dictionary/package'
import type { LocalDate } from '../domain/dates'
import type { LanguageCode } from '../domain/language/config'
import type { ListeningResource } from '../domain/listening'
import type { QuizSessionRecord } from '../domain/quiz'
import type { ReviewEvent, ReviewProgress } from '../domain/review'
import type { SlangEntry } from '../domain/slang'
import type { FlashcardPreferences } from '../domain/study/preferences'
import type { PlannerSettings, StudyDay } from '../domain/study-plan/planner'
import type { TranslationLanguage, VocabularyItem } from '../domain/vocabulary'
import type { WiktionaryEntry } from '../domain/wiktionary'

function word(
  id: string,
  level: VocabularyItem['level'] = 'A1',
  language: LanguageCode = 'fr',
): VocabularyItem {
  return {
    id,
    language,
    lemma: id,
    partOfSpeech: 'NOUN',
    translations: [`t-${id}`],
    register: 'neutral',
    level,
    theme: 'test',
    source: 'test',
  }
}

function fakePorts() {
  const seen = new Map<string, Map<string, number>>()
  const progress = new Map<string, ReviewProgress>()
  const reviews: ReviewEvent[] = []
  const quizzes: Omit<QuizSessionRecord, 'id'>[] = []
  const settings = new Map<string, unknown>()
  const customWords: VocabularyItem[] = []
  const favorites = new Set<string>()
  const listening: ListeningResource[] = []
  const slang: SlangEntry[] = []
  const events: ReviewEvent[] = []
  const plannerDays: StudyDay[] = []
  let plannerSettings: PlannerSettings = { dailyGoal: 20, studyWeekdays: [0, 1, 2, 3, 4, 5, 6] }
  let prefs: FlashcardPreferences = { level: 'ALL', perSession: 10 }
  let name = ''
  let firstUse: LocalDate = '2026-01-15'
  let installState: DictionaryInstallState = {
    phase: 'idle',
    downloaded: 0,
    total: 0,
    completedChunks: 0,
    totalChunks: 0,
    version: null,
    updating: false,
    error: null,
  }
  const dictWords = [
    word('fr:a', 'A1', 'fr'),
    word('fr:b', 'A2', 'fr'),
    word('en:run', 'A1', 'en'),
  ]
  const listeners = new Set<() => void>()
  let speechCalls: Array<{ text: string; bcp47: string; rate: number }> = []
  let randomValue = 0
  let now = new Date('2026-12-19T10:00:00.000Z')
  const dictionaryEntry: WiktionaryEntry = {
    id: 'fr:a',
    language: 'fr',
    word: 'a',
    normalized: 'a',
    partOfSpeech: 'NOUN',
    translations: ['t-a'],
    meanings: [],
    tags: [],
    forms: [],
  }

  const ports: AppPorts = {
    clock: { now: () => now, today: () => '2026-12-19' },
    random: { next: () => randomValue },
    vocabulary: {
      getStudyWords: async (language, level) =>
        dictWords.filter(
          (item) =>
            item.language === language && (level === 'ALL' || item.level === level),
        ),
      countByLevel: async (language) => ({
        A1: dictWords.filter((item) => item.language === language && item.level === 'A1').length,
        A2: dictWords.filter((item) => item.language === language && item.level === 'A2').length,
        N5: 0,
      }),
    },
    seenWords: {
      loadSeenWords: async (context, filter, language) =>
        new Map(seen.get(`${language}:${context}:${filter}`) ?? []),
      saveSeenWords: async (context, filter, value, language) => {
        seen.set(`${language}:${context}:${filter}`, new Map(value))
      },
      clearSeenWords: async (context, filter, language) => {
        seen.delete(`${language}:${context}:${filter}`)
      },
    },
    progress: {
      load: async () => new Map(progress),
      save: async (item) => {
        progress.set(item.id, item)
      },
      replace: async (items) => {
        progress.clear()
        for (const item of items) progress.set(item.id, item)
      },
    },
    reviewLog: {
      log: async (wordId, rating, at, language) => {
        reviews.push({ wordId, rating, at: at.toISOString(), language })
      },
      loadAll: async () => [...events],
    },
    quizSessions: {
      save: async (record) => {
        quizzes.push(record)
        return quizzes.length
      },
      load: async () => quizzes.map((record, index) => ({ ...record, id: index + 1 })),
    },
    flashcardPreferences: {
      load: async () => ({ ...prefs }),
      save: async (value) => {
        prefs = { ...value }
      },
    },
    planner: {
      loadSettings: async () => ({ ...plannerSettings }),
      saveSettings: async (value) => {
        plannerSettings = { ...value }
      },
      loadDays: async () => [...plannerDays],
      recordActivity: async (date) => {
        plannerDays.push({ date, cards: 1, goal: 20 })
      },
    },
    firstUse: { load: async () => firstUse },
    profile: {
      loadName: async () => name,
      saveName: async (value) => {
        name = value.trim()
      },
    },
    library: {
      loadCustomWords: async () => [...customWords],
      addCustomWords: async (items) => {
        customWords.push(...items)
      },
      loadFavorites: async () => new Set(favorites),
      saveFavorite: async (id, favorite) => {
        if (favorite) favorites.add(id)
        else favorites.delete(id)
      },
      addDictionaryFavorite: async (entry, translationLanguage: TranslationLanguage) => {
        const item = word(entry.id, 'PERSONAL', (entry.language ?? 'fr') as LanguageCode)
        item.translations = entry.translations
        item.translationLanguage = translationLanguage
        customWords.push(item)
        favorites.add(entry.id)
        return item
      },
      removeDictionaryFavorite: async (id) => {
        const index = customWords.findIndex((item) => item.id === id)
        if (index >= 0) customWords.splice(index, 1)
        favorites.delete(id)
      },
    },
    dictionary: {
      getStudyWords: async (language, level) =>
        dictWords.filter(
          (item) =>
            item.language === language && (level === 'ALL' || item.level === level),
        ),
      countByLevel: async (language) => ({
        A1: dictWords.filter((item) => item.language === language && item.level === 'A1').length,
        A2: dictWords.filter((item) => item.language === language && item.level === 'A2').length,
        N5: 0,
      }),
      getWordById: async (id) => dictWords.find((item) => item.id === id),
      loadLevels: async () => ({}),
      loadSlang: async () => [dictionaryEntry],
      loadStatus: async (): Promise<DictionaryInstallStatus> => ({
        installed: true,
        version: '1',
        count: 1,
        bytes: 100,
        chunks: ['a'],
      }),
      estimateSize: async () => 1024,
      install: async () => {
        installState = { ...installState, phase: 'complete' }
        for (const listener of listeners) listener()
      },
      remove: async () => {
        installState = { ...installState, phase: 'idle' }
      },
      installState: () => installState,
      subscribeInstall: (listener) => {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
      search: async () => ({ entries: [dictionaryEntry], total: 1 }),
      suggest: async () => ['a'],
    },
    listening: {
      load: async (language) => listening.filter((item) => item.language === language),
      save: async (item) => {
        listening.push(item)
      },
      remove: async (id) => {
        const index = listening.findIndex((item) => item.id === id)
        if (index >= 0) listening.splice(index, 1)
      },
      create: (language) => ({
        id: `listening:${language}:1`,
        language,
        title: '',
        description: '',
        kind: 'podcast',
        level: language === 'ja' ? 'N5' : 'A1',
        url: '',
        source: '',
      }),
    },
    slang: {
      load: async (language) => slang.filter((item) => (item.language ?? 'fr') === language),
      save: async (item) => {
        slang.push(item)
      },
      remove: async (id) => {
        const index = slang.findIndex((item) => item.id === id)
        if (index >= 0) slang.splice(index, 1)
      },
      create: (language) => ({
        id: `slang:${language}:1`,
        language,
        expression: '',
        meaning: '',
      }),
    },
    userData: {
      serialize: async () => '{"ok":true}',
      parse: () => ({ ok: false }),
      importData: async () => ({ ok: false }),
    },
    language: {
      getSetting: async (key) => settings.get(key),
      getAllSettings: async () => [...settings].map(([key, value]) => ({ key, value })),
      setSetting: async (key, value) => {
        settings.set(key, value)
      },
      migrateLegacyData: async () => undefined,
    },
    speech: {
      isSupported: () => true,
      hasVoice: () => true,
      speak: (text, bcp47, rate) => {
        speechCalls.push({ text, bcp47, rate })
      },
      onVoicesChanged: () => () => undefined,
    },
    strokes: {
      load: async () => null,
    },
  }
  return {
    ports,
    seen,
    progress,
    reviews,
    quizzes,
    settings,
    customWords,
    favorites,
    listening,
    slang,
    events,
    plannerDays,
    getPlannerSettings: () => plannerSettings,
    getPrefs: () => prefs,
    getName: () => name,
    setFirstUse: (value: LocalDate) => {
      firstUse = value
    },
    addEvent: (event: ReviewEvent) => events.push(event),
    getInstallState: () => installState,
    setRandom: (value: number) => {
      randomValue = value
    },
    setNow: (value: Date) => {
      now = value
    },
    getSpeechCalls: () => speechCalls,
  }
}

describe('casos de uso da aplicação', () => {
  it('inicia sessão priorizando palavras nunca vistas e controla seen por idioma/contexto', async () => {
    const fake = fakePorts()
    const app = createApplication(fake.ports)
    fake.seen.set('fr:flashcards:A1', new Map([['fr:a', 10]]))

    const result = await app.study.startStudySession({
      language: 'fr',
      level: 'A1',
      translationLanguage: 'pt',
      size: 2,
    })

    expect(result.pool.map((item) => item.id)).toEqual(['fr:a'])
    expect(result.selected.map((item) => item.id)).toEqual(['fr:a'])
    expect(fake.seen.get('fr:flashcards:A1')?.get('fr:a')).toBeGreaterThan(10)

    const reset = await app.study.startFreshWords('flashcards', 'A1', result.pool, 1, 'fr')
    expect(reset).toHaveLength(1)
  })

  it('inicia prática no contexto quiz e grava progresso e revisão', async () => {
    const fake = fakePorts()
    const app = createApplication(fake.ports)
    fake.setNow(new Date('2026-12-19T12:00:00.000Z'))

    const practice = await app.study.startPracticeSession({
      language: 'fr',
      level: 'ALL',
      translationLanguage: 'pt',
      size: 1,
    })
    expect(practice.selected).toHaveLength(1)

    const progress = await app.study.recordReview({
      progress: fake.progress,
      itemId: practice.selected[0].id,
      rating: 'good',
      today: '2026-12-19',
      language: 'fr',
      at: new Date('2026-12-19T12:00:00.000Z'),
    })

    expect(progress.repetitions).toBe(1)
    expect(fake.progress.get(practice.selected[0].id)?.nextReview).toBe('2026-12-20')
    expect(fake.reviews).toEqual([
      {
        wordId: practice.selected[0].id,
        rating: 'good',
        at: '2026-12-19T12:00:00.000Z',
        language: 'fr',
      },
    ])
  })

  it('finaliza quiz calculando placar e salvando sessão', async () => {
    const fake = fakePorts()
    const app = createApplication(fake.ports)

    const score = await app.study.finishQuiz({
      language: 'ja',
      level: 'N5',
      mode: 'quiz',
      answers: [
        { questionIndex: 0, itemId: 'ja:a', correct: true },
        { questionIndex: 1, itemId: 'ja:b', correct: false },
      ],
      at: new Date('2026-12-19T12:00:00.000Z'),
    })

    expect(score).toEqual({ correct: 1, wrong: 1, answered: 2, percent: 50 })
    expect(fake.quizzes[0]).toMatchObject({
      language: 'ja',
      level: 'N5',
      mode: 'quiz',
      correct: 1,
      wrong: 1,
    })
  })

  it('treino livre nao altera o agendamento', async () => {
    const fake = fakePorts()
    const app = createApplication(fake.ports)
    fake.addEvent({
      wordId: 'ja:a',
      rating: 'good',
      at: '2026-12-19T12:00:00.000Z',
      language: 'ja',
    })
    const reviewsBefore = fake.reviews.length
    const eventsBefore = fake.events.length

    await app.study.finishQuiz({
      language: 'ja',
      level: 'N5',
      mode: 'free',
      answers: [{ questionIndex: 0, itemId: 'ja:a', correct: true }],
      at: new Date('2026-12-19T12:00:00.000Z'),
    })

    expect(fake.progress.size).toBe(0)
    expect(fake.reviews).toHaveLength(reviewsBefore)
    expect(fake.events).toHaveLength(eventsBefore)
  })

  it('consulta ritmo filtrando idioma, calendário e limites de mês', async () => {
    const fake = fakePorts()
    const app = createApplication(fake.ports)
    fake.addEvent({
      wordId: 'fr:a',
      rating: 'good',
      at: '2026-12-18T10:00:00.000Z',
      language: 'fr',
    })
    fake.addEvent({
      wordId: 'ja:a',
      rating: 'good',
      at: '2026-12-18T11:00:00.000Z',
      language: 'ja',
    })

    const rhythm = await app.rhythm.rhythm({
      events: fake.events,
      language: 'fr',
      today: '2026-12-19',
      month: '2026-12',
      firstUse: '2026-01-15',
    })

    expect(rhythm.events).toHaveLength(1)
    expect(rhythm.monthReviews).toBe(1)
    expect(rhythm.monthStudied).toBe(1)
    expect(rhythm.canPrevious).toBe(true)
    expect(rhythm.canNext).toBe(false)
    await app.rhythm.recordActivity('2026-12-19')
    expect(fake.plannerDays).toEqual([{ date: '2026-12-19', cards: 1, goal: 20 }])
  })

  it('carrega perfil com progresso por nível e salva nome', async () => {
    const fake = fakePorts()
    const app = createApplication(fake.ports)
    fake.progress.set('fr:a', {
      id: 'fr:a',
      ease: 2.5,
      interval: 1,
      repetitions: 1,
    })

    await app.profile.saveName('  Ana  ')
    expect(fake.getName()).toBe('Ana')
    const data = await app.profile.loadProfileData('fr', 'pt')
    expect(data.name).toBe('Ana')
    expect(data.levels.find((entry) => entry.level === 'A1')).toMatchObject({
      total: 1,
      started: 1,
      percent: 100,
    })
  })

  it('expõe casos de uso de dicionário, biblioteca e preferências', async () => {
    const fake = fakePorts()
    const app = createApplication(fake.ports)

    expect(await app.dictionary.search({ language: 'fr' })).toEqual({
      entries: [expect.objectContaining({ id: 'fr:a' })],
      total: 1,
    })
    expect(await app.dictionary.suggest('a', 5, 'fr')).toEqual(['a'])
    expect(await app.dictionary.estimateSize('en')).toBe(1024)
    expect((await app.dictionary.loadStatus('fr')).installed).toBe(true)
    expect(await app.dictionary.loadSlang('fr')).toHaveLength(1)
    await app.dictionary.install('fr')
    expect(fake.getInstallState().phase).toBe('complete')
    await app.dictionary.remove('fr')
    expect(fake.getInstallState().phase).toBe('idle')

    await app.library.addWords([word('fr:custom')])
    expect((await app.library.loadLibrary()).customWords).toHaveLength(1)
    expect(await app.library.toggleFavorite('fr:a', new Set())).toBe(true)
    expect(fake.favorites.has('fr:a')).toBe(true)
    await app.library.removeDictionaryFavorite('fr:a')
    expect(fake.favorites.has('fr:a')).toBe(false)

    await app.preferences.saveFlashcardPreferences({ level: 'A2', perSession: 25 }, 'fr')
    expect(await app.preferences.loadFlashcardPreferences('fr')).toEqual({
      level: 'A2',
      perSession: 25,
    })
    await app.preferences.saveSetting('theme', 'dark')
    expect(await app.preferences.loadSetting('theme')).toBe('dark')
    await app.preferences.savePlannerSettings({ dailyGoal: 30, studyWeekdays: [1, 2] })
    expect((await app.preferences.loadPlanner()).settings.dailyGoal).toBe(30)
    expect(await app.userData.serialize()).toBe('{"ok":true}')
    expect(app.userData.parse('x')).toEqual({ ok: false })
    await expect(app.userData.importData('x')).resolves.toEqual({ ok: false })
  })

  it('seleciona BCP-47 da voz por idioma e velocidade', () => {
    const fake = fakePorts()
    const app = createApplication(fake.ports)
    expect(app.speech.isSupported()).toBe(true)
    expect(app.speech.hasVoice('en', 'en-GB')).toBe(true)
    app.speech.speak('hello', 'en', 'en-GB', 0.75)
    app.speech.speak('hola', 'fr', 'en-US', 1)
    expect(fake.getSpeechCalls()).toEqual([
      { text: 'hello', bcp47: 'en-GB', rate: 0.75 },
      { text: 'hola', bcp47: 'fr-FR', rate: 1 },
    ])
  })
})
