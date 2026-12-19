import { Flame, Layers, Repeat, Trophy } from 'lucide-react'
import { messages } from '../i18n'

interface OverviewStatsProps {
  streak: number
  best: number
  reviews: number
  sessions: number
}

export function OverviewStats({ streak, best, reviews, sessions }: OverviewStatsProps) {
  const text = messages.overview
  return (
    <div className="overview-stats">
      <article className="panel stat-card stat-rose">
        <Flame size={20} aria-hidden="true" />
        <span className="stat-label">{text.currentStreak}</span>
        <strong className="stat-value">{streak}</strong>
        <span className="stat-unit">{text.day(streak)}</span>
      </article>
      <article className="panel stat-card stat-lavender">
        <Trophy size={20} aria-hidden="true" />
        <span className="stat-label">{text.bestStreak}</span>
        <strong className="stat-value">{best}</strong>
        <span className="stat-unit">{text.day(best)}</span>
      </article>
      <article className="panel stat-card stat-honey">
        <Repeat size={20} aria-hidden="true" />
        <span className="stat-label">{text.totalReviews}</span>
        <strong className="stat-value">{reviews}</strong>
        <span className="stat-unit">{text.review(reviews)}</span>
      </article>
      <article className="panel stat-card stat-sage">
        <Layers size={20} aria-hidden="true" />
        <span className="stat-label">{text.totalSessions}</span>
        <strong className="stat-value">{sessions}</strong>
        <span className="stat-unit">{text.session(sessions)}</span>
      </article>
    </div>
  )
}
