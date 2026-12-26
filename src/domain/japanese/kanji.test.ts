import { describe, expect, it } from 'vitest'
import {
  KANJI_LEVELS,
  KANJI_LESSON_TOTAL,
  filterKanjiForLanguage,
  getAllKanji,
  getKanjiEntries,
  getKanjiLesson,
  getKanjiLessons,
  kanjiMeanings,
} from './kanji'
import { TRAIL_PHASE_LESSONS } from './trail'

describe('dados de kanji', () => {
  it('tem as contagens esperadas por nivel JLPT', () => {
    expect(getKanjiEntries('N5')).toHaveLength(79)
    expect(getKanjiEntries('N4')).toHaveLength(166)
    expect(getKanjiEntries('N3')).toHaveLength(367)
    expect(getKanjiEntries('N2')).toHaveLength(367)
    expect(getKanjiEntries('N1')).toHaveLength(1232)
    expect(getAllKanji()).toHaveLength(2211)
  })

  it('organiza licoes guiadas de ate 10 kanji e alinha com a trilha', () => {
    expect(KANJI_LESSON_TOTAL).toBe(223)
    expect(TRAIL_PHASE_LESSONS.kanji).toBe(KANJI_LESSON_TOTAL)
    for (const level of KANJI_LEVELS) {
      const lessons = getKanjiLessons(level)
      expect(lessons.flatMap((lesson) => lesson.entries)).toHaveLength(
        getKanjiEntries(level).length,
      )
      for (const lesson of lessons) {
        expect(lesson.entries.length).toBeGreaterThan(0)
        expect(lesson.entries.length).toBeLessThanOrEqual(10)
        expect(getKanjiLesson(level, lesson.id)?.id).toBe(lesson.id)
      }
    }
  })

  it('filtra significados pelo idioma das traducoes', () => {
    const all = getAllKanji()
    const pt = filterKanjiForLanguage(all, 'pt')
    const en = filterKanjiForLanguage(all, 'en')
    expect(en).toHaveLength(2211)
    expect(pt).toHaveLength(1929)
    expect(getKanjiEntries('N5').every((entry) => kanjiMeanings(entry, 'pt').length > 0)).toBe(true)
    const missingPt = getKanjiEntries('N1').find((entry) => entry.pt.length === 0)!
    expect(missingPt).toBeDefined()
    expect(kanjiMeanings(missingPt, 'en').length).toBeGreaterThan(0)
    expect(kanjiMeanings(missingPt, 'pt')).toEqual([])
  })
})
