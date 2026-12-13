import { HashRouter, Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { messages } from './i18n'
import { StudyScreen } from './screens/StudyScreen'
import { TodayScreen } from './screens/TodayScreen'

const tabs = [
  { to: '/hoje', label: messages.tabs.today },
  { to: '/estudar', label: messages.tabs.study },
  { to: '/dicionario', label: messages.tabs.dictionary },
  { to: '/planner', label: messages.tabs.planner },
]

function Placeholder({ title }: { title: string }) {
  return (
    <section className="placeholder">
      <h1>{title}</h1>
      <p className="muted">{messages.placeholder.soon}</p>
    </section>
  )
}

export default function App() {
  return (
    <HashRouter>
      <div className="app-shell">
        <main className="content">
          <Routes>
            <Route path="/" element={<Navigate to="/estudar" replace />} />
            <Route path="/hoje" element={<TodayScreen />} />
            <Route path="/estudar" element={<StudyScreen />} />
            <Route
              path="/dicionario"
              element={<Placeholder title={messages.tabs.dictionary} />}
            />
            <Route path="/planner" element={<Placeholder title={messages.tabs.planner} />} />
            <Route path="*" element={<Navigate to="/estudar" replace />} />
          </Routes>
        </main>

        <nav className="tabbar" aria-label={messages.tabs.label}>
          {tabs.map((tab) => (
            <NavLink key={tab.to} to={tab.to}>
              {tab.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </HashRouter>
  )
}
