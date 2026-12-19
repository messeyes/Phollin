import { messages } from '../i18n'

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

interface WikiLetterFilterProps {
  selected: string | null
  onSelect: (letter: string) => void
}

export function WikiLetterFilter({ selected, onSelect }: WikiLetterFilterProps) {
  return (
    <div className="wiki-letters" role="group" aria-label={messages.dictionary.lettersLabel}>
      {LETTERS.map((item) => {
        const value = item.toLowerCase()
        return (
          <button
            key={item}
            type="button"
            className={`letter-button${selected === value ? ' active' : ''}`}
            aria-pressed={selected === value}
            onClick={() => onSelect(value)}
          >
            {item}
          </button>
        )
      })}
    </div>
  )
}
