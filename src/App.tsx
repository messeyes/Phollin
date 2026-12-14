import { HashRouter, Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { messages } from './i18n'
import { DictionaryScreen } from './screens/DictionaryScreen'
import { PlannerScreen } from './screens/PlannerScreen'
import { StudyScreen } from './screens/StudyScreen'
import { TodayScreen } from './screens/TodayScreen'

const tabs = [
  { to: '/hoje', label: messages.tabs.today },
  { to: '/estudar', label: messages.tabs.study },
  { to: '/dicionario', label: messages.tabs.dictionary },
  { to: '/planner', label: messages.tabs.planner },
]

export default function App() {
  return (
    <HashRouter>
      <div className="app-shell">
        <main className="content">
          <Routes>
            <Route path="/" element={<Navigate to="/estudar" replace />} />
            <Route path="/hoje" element={<TodayScreen />} />
            <Route path="/estudar" element={<StudyScreen />} />
            <Route path="/dicionario" element={<DictionaryScreen />} />
            <Route path="/planner" element={<PlannerScreen />} />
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
