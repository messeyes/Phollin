import { describe, expect, it } from 'vitest'
import {
  computeQuizScore,
  recordQuizAnswer,
  type QuizAnswer,
} from './quiz-score'

function answer(questionIndex: number, correct: boolean, itemId = `fr:item${questionIndex}:NOUN`): QuizAnswer {
  return { questionIndex, itemId, correct }
}

describe('placar do quiz', () => {
  it('conta acertos e erros', () => {
    const score = computeQuizScore([
      answer(0, true),
      answer(1, false),
      answer(2, true),
      answer(3, true),
    ])

    expect(score).toEqual({ correct: 3, wrong: 1, answered: 4, percent: 75 })
  })

  it('conta cada pergunta uma única vez mesmo com toque repetido', () => {
    let answers: QuizAnswer[] = []
    answers = recordQuizAnswer(answers, answer(0, true))
    answers = recordQuizAnswer(answers, answer(0, false))
    answers = recordQuizAnswer(answers, answer(0, true))
    answers = recordQuizAnswer(answers, answer(1, false))

    expect(answers).toHaveLength(2)
    expect(computeQuizScore(answers)).toEqual({
      correct: 1,
      wrong: 1,
      answered: 2,
      percent: 50,
    })
  })

  it('arredonda a porcentagem corretamente', () => {
    expect(computeQuizScore([answer(0, true), answer(1, true), answer(2, false)]).percent).toBe(67)
    expect(computeQuizScore([answer(0, true), answer(1, false), answer(2, false), answer(3, false), answer(4, false), answer(5, false)]).percent).toBe(17)
    expect(computeQuizScore([answer(0, true), answer(1, true), answer(2, true), answer(3, true), answer(4, true), answer(5, false)]).percent).toBe(83)
  })

  it('calcula sessão parcial usando apenas as perguntas respondidas', () => {
    const score = computeQuizScore([answer(0, true), answer(1, false), answer(2, true)])

    expect(score).toEqual({ correct: 2, wrong: 1, answered: 3, percent: 67 })
  })

  it('trata sessão sem respostas, só acertos e só erros sem divisão por zero', () => {
    expect(computeQuizScore([])).toEqual({ correct: 0, wrong: 0, answered: 0, percent: 0 })
    expect(computeQuizScore([answer(0, true), answer(1, true)])).toEqual({
      correct: 2,
      wrong: 0,
      answered: 2,
      percent: 100,
    })
    expect(computeQuizScore([answer(0, false), answer(1, false)])).toEqual({
      correct: 0,
      wrong: 2,
      answered: 2,
      percent: 0,
    })
  })
})
