import { messages } from '../i18n'

export function PlaceholderScreen({ page }: { page: keyof typeof messages.pages }) {
  const content = messages.pages[page]

  return (
    <section className="page">
      <header className="page-header">
        <h1>{content.title}</h1>
        <p>{content.description}</p>
      </header>
      <div className="panel placeholder-panel">
        <p>{messages.shell.comingSoon}</p>
      </div>
    </section>
  )
}
