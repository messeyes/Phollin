import type { Level } from './vocabulary'

export const LISTENING_KINDS = ['podcast', 'video', 'radio', 'series'] as const

export type ListeningKind = (typeof LISTENING_KINDS)[number]

export interface ListeningResource {
  id: string
  title: string
  description: string
  kind: ListeningKind
  level: Level
  url: string
  source: string
}
