import { CalendarDays, Flame, Languages, Repeat, Trophy, type LucideIcon } from 'lucide-react'
import { messages } from '../i18n'

interface ProfileStatsProps {
  level: string
  startedOn: string
  words: number
  reviews: number
  streak: string
}

export function ProfileStats({ level, startedOn, words, reviews, streak }: ProfileStatsProps) {
  const stats: Array<{ icon: LucideIcon; value: string | number; label: string }> = [
    { icon: Languages, value: level, label: messages.profile.level },
    { icon: CalendarDays, value: startedOn, label: messages.profile.started },
    { icon: Repeat, value: words, label: messages.profile.words },
    { icon: Trophy, value: reviews, label: messages.profile.reviews },
    { icon: Flame, value: streak, label: messages.profile.streak },
  ]
  return (
    <div className="profile-stats">
      {stats.map(({ icon: Icon, value, label }) => (
        <div key={label} className="panel profile-stat">
          <Icon size={18} aria-hidden="true" />
          <strong>{value}</strong>
          <span>{label}</span>
        </div>
      ))}
    </div>
  )
}
