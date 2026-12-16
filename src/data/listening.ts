import type { ListeningResource } from '../domain/listening'

export const LEGACY_LISTENING_IDS = [
  'coffee-break-french',
  'rfi-savoirs',
  'tv5monde-apprendre',
  'comme-une-francaise',
]

export const LISTENING_RESOURCES: ListeningResource[] = [
  {
    id: 'innerfrench',
    title: 'InnerFrench',
    description: 'Podcast em francês natural, com transcrições e temas do dia a dia.',
    kind: 'podcast',
    level: 'B1',
    url: 'https://innerfrench.com/podcast/',
    source: 'InnerFrench',
  },
  {
    id: 'francais-authentique',
    title: 'Français Authentique',
    description: 'Áudios curtos e expressões usadas por falantes nativos.',
    kind: 'podcast',
    level: 'A2',
    url: 'https://www.francaisauthentique.com/',
    source: 'Français Authentique',
  },
  {
    id: 'easy-french',
    title: 'Easy French',
    description: 'Entrevistas nas ruas de Paris com legendas em francês e inglês.',
    kind: 'youtube',
    level: 'A2',
    url: 'https://www.youtube.com/@EasyFrench',
    source: 'Easy Languages',
  },
  {
    id: 'arte',
    title: 'ARTE',
    description: 'Documentários, cinema e programas culturais em francês.',
    kind: 'site',
    level: 'B2',
    url: 'https://www.arte.tv/fr/',
    source: 'ARTE',
  },
  {
    id: 'radio-france',
    title: 'Radio France',
    description: 'Rádios ao vivo e programas variados para escutar bastante.',
    kind: 'radio',
    level: 'B1',
    url: 'https://www.radiofrance.fr/',
    source: 'Radio France',
  },
]
