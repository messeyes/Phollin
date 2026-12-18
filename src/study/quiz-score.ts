export interface QuizAnswer {
  questionIndex: number
  itemId: string
  correct: boolean
}

export interface QuizScore {
  correct: number
  wrong: number
  answered: number
  percent: number
}

export function recordQuizAnswer(
  answers: readonly QuizAnswer[],
  answer: QuizAnswer,
): QuizAnswer[] {
  if (answers.some((entry) => entry.questionIndex === answer.questionIndex)) {
    return [...answers]
  }
  return [...answers, answer]
}

export function computeQuizScore(answers: readonly QuizAnswer[]): QuizScore {
  const answered = answers.length
  const correct = answers.filter((answer) => answer.correct).length
  const wrong = answered - correct
  const percent = answered === 0 ? 0 : Math.round((correct / answered) * 100)

  return { correct, wrong, answered, percent }
}
