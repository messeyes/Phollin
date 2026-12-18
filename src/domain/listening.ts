import type { Language, Level } from './vocabulary'

export const LISTENING_KINDS = [
  'youtube',
  'podcast',
  'site',
  'music',
  'radio',
  'series',
] as const

export type ListeningKind = (typeof LISTENING_KINDS)[number]

export interface ListeningResource {
  id: string
  language?: Language
  title: string
  description: string
  kind: ListeningKind
  level: Level
  url: string
  source: string
}
