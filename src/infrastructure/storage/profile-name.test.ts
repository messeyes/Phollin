import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { profileInitials } from '../../domain/profile'
import { loadProfileName, saveProfileName } from './profile-name'

beforeEach(async () => {
  await db.settings.clear()
})

afterAll(async () => {
  await db.delete()
})

describe('nome do perfil', () => {
  it('começa sem nome', async () => {
    expect(await loadProfileName()).toBe('')
    expect(profileInitials('')).toBe('FR')
  })

  it('salva o nome aparado no aparelho', async () => {
    await saveProfileName('  Ana Silva  ')

    expect(await loadProfileName()).toBe('Ana Silva')
    expect(profileInitials(await loadProfileName())).toBe('AS')
  })

  it('apaga o nome quando recebe texto vazio', async () => {
    await saveProfileName('Ana')
    await saveProfileName('   ')

    expect(await loadProfileName()).toBe('')
  })

  it('usa a primeira letra de até duas palavras', () => {
    expect(profileInitials('Marie')).toBe('M')
    expect(profileInitials('JeanLuc Picard')).toBe('JP')
  })
})
