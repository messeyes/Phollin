import { describe, expect, it } from 'vitest'
import { messages } from './index'

describe('mensagens em português', () => {
  it('concorda o resultado da busca no singular e no plural', () => {
    expect(messages.dictionary.search.results(1)).toBe('1 palavra encontrada')
    expect(messages.dictionary.search.results(2)).toBe('2 palavras encontradas')
  })
})
