import type { ListeningResource } from '../../domain/listening'
import type { LanguageCode } from '../../domain/language/config'

export const LEGACY_LISTENING_IDS = [
  'coffee-break-french',
  'rfi-savoirs',
  'tv5monde-apprendre',
  'comme-une-francaise',
]

export const LISTENING_RESOURCES: ListeningResource[] = [
  {
    id: 'innerfrench',
    language: 'fr',
    title: 'InnerFrench',
    description: 'Podcast em francês natural, com transcrições e temas do dia a dia.',
    kind: 'podcast',
    level: 'B1',
    url: 'https://innerfrench.com/podcast/',
    source: 'InnerFrench',
  },
  {
    id: 'francais-authentique',
    language: 'fr',
    title: 'Français Authentique',
    description: 'Áudios curtos e expressões usadas por falantes nativos.',
    kind: 'podcast',
    level: 'A2',
    url: 'https://www.francaisauthentique.com/',
    source: 'Français Authentique',
  },
  {
    id: 'easy-french',
    language: 'fr',
    title: 'Easy French',
    description: 'Entrevistas nas ruas de Paris com legendas em francês e inglês.',
    kind: 'youtube',
    level: 'A2',
    url: 'https://www.youtube.com/@EasyFrench',
    source: 'Easy Languages',
  },
  {
    id: 'arte',
    language: 'fr',
    title: 'ARTE',
    description: 'Documentários, cinema e programas culturais em francês.',
    kind: 'site',
    level: 'B2',
    url: 'https://www.arte.tv/fr/',
    source: 'ARTE',
  },
  {
    id: 'radio-france',
    language: 'fr',
    title: 'Radio France',
    description: 'Rádios ao vivo e programas variados para escutar bastante.',
    kind: 'radio',
    level: 'B1',
    url: 'https://www.radiofrance.fr/',
    source: 'Radio France',
  },
]


const EN_RESOURCES: ListeningResource[] = [
  {
    id: 'en-bbc-6-minute',
    language: 'en',
    title: 'BBC Learning English — 6 Minute English',
    description: 'Conversas curtas em inglês britânico sobre temas atuais, com transcrição.',
    kind: 'podcast',
    level: 'B1',
    url: 'https://www.bbc.co.uk/learningenglish/english/features/6-minute-english',
    source: 'BBC Learning English',
  },
  {
    id: 'en-english-we-speak',
    language: 'en',
    title: 'BBC Learning English — The English We Speak',
    description: 'Expressões informais e gírias explicadas em poucos minutos.',
    kind: 'podcast',
    level: 'B1',
    url: 'https://www.bbc.co.uk/learningenglish/english/features/the-english-we-speak',
    source: 'BBC Learning English',
  },
  {
    id: 'en-voa-learning',
    language: 'en',
    title: 'VOA Learning English',
    description: 'Notícias e histórias em inglês simplificado, com áudio e texto.',
    kind: 'site',
    level: 'A2',
    url: 'https://learningenglish.voanews.com/',
    source: 'VOA Learning English',
  },
  {
    id: 'en-ted-talks',
    language: 'en',
    title: 'TED Talks',
    description: 'Palestras gratuitas em inglês com legendas em vários idiomas.',
    kind: 'site',
    level: 'B2',
    url: 'https://www.ted.com/talks',
    source: 'TED',
  },
  {
    id: 'en-bbc-learning-english',
    language: 'en',
    title: 'BBC Learning English',
    description: 'Cursos, vídeos e programas gratuitos para praticar inglês.',
    kind: 'site',
    level: 'A2',
    url: 'https://www.bbc.co.uk/learningenglish',
    source: 'BBC Learning English',
  },
]

const JA_RESOURCES: ListeningResource[] = [
  {
    id: 'ja-nhk-easy-japanese',
    language: 'ja',
    title: 'NHK WORLD-JAPAN — Easy Japanese',
    description: 'Lições curtas de japonês com áudio, texto e explicações em inglês.',
    kind: 'site',
    level: 'N5',
    url: 'https://www3.nhk.or.jp/nhkworld/en/learnjapanese/',
    source: 'NHK WORLD-JAPAN',
  },
  {
    id: 'ja-nhk-news-web-easy',
    language: 'ja',
    title: 'NHK News Web Easy',
    description: 'Notícias em japonês simples com furigana e áudio.',
    kind: 'site',
    level: 'N4',
    url: 'https://www3.nhk.or.jp/news/easy/',
    source: 'NHK',
  },
  {
    id: 'ja-nihongo-con-teppei',
    language: 'ja',
    title: 'Nihongo con Teppei',
    description: 'Podcast de conversação em japonês acessível para iniciantes.',
    kind: 'podcast',
    level: 'N4',
    url: 'https://nihongoconteppei.com/',
    source: 'Nihongo con Teppei',
  },
  {
    id: 'ja-japanesepod101-free',
    language: 'ja',
    title: 'JapanesePod101 — conteúdos gratuitos',
    description: 'Aulas em áudio e vídeo gratuitas para ouvir japonês do dia a dia.',
    kind: 'podcast',
    level: 'N5',
    url: 'https://www.japanesepod101.com/',
    source: 'JapanesePod101',
  },
  {
    id: 'ja-comprehensible-japanese',
    language: 'ja',
    title: 'Comprehensible Japanese',
    description: 'Vídeos gratuitos de japonês compreensível com contexto visual.',
    kind: 'youtube',
    level: 'N5',
    url: 'https://cijapanese.com/',
    source: 'Comprehensible Japanese',
  },
]

export const LISTENING_RESOURCES_BY_LANGUAGE: Record<
  LanguageCode,
  ListeningResource[]
> = {
  fr: LISTENING_RESOURCES,
  en: EN_RESOURCES,
  ja: JA_RESOURCES,
}
