import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './layout/AppShell'
import { FlashcardsScreen } from './screens/FlashcardsScreen'
import { OverviewScreen } from './screens/OverviewScreen'
import { PlaceholderScreen } from './screens/PlaceholderScreen'

export default function App() {
  return (
    <HashRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<Navigate to="/overview" replace />} />
          <Route path="/overview" element={<OverviewScreen />} />
          <Route path="/flashcards" element={<FlashcardsScreen />} />
          <Route path="/dictionary" element={<PlaceholderScreen page="dictionary" />} />
          <Route path="/listening" element={<PlaceholderScreen page="listening" />} />
          <Route path="/slang" element={<PlaceholderScreen page="slang" />} />
          <Route path="/favorites" element={<PlaceholderScreen page="favorites" />} />
          <Route path="/settings" element={<PlaceholderScreen page="settings" />} />
          <Route path="/profile" element={<PlaceholderScreen page="profile" />} />
          <Route path="/hoje" element={<Navigate to="/overview" replace />} />
          <Route path="/estudar" element={<Navigate to="/flashcards" replace />} />
          <Route path="/dicionario" element={<Navigate to="/dictionary" replace />} />
          <Route path="/planner" element={<Navigate to="/overview" replace />} />
          <Route path="*" element={<Navigate to="/overview" replace />} />
        </Routes>
      </AppShell>
    </HashRouter>
  )
}
