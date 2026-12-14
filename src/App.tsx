import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './layout/AppShell'
import { DictionaryScreen } from './screens/DictionaryScreen'
import { FavoritesScreen } from './screens/FavoritesScreen'
import { FlashcardsScreen } from './screens/FlashcardsScreen'
import { OverviewScreen } from './screens/OverviewScreen'
import { PlaceholderScreen } from './screens/PlaceholderScreen'
import { SlangScreen } from './screens/SlangScreen'

export default function App() {
  return (
    <HashRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<Navigate to="/overview" replace />} />
          <Route path="/overview" element={<OverviewScreen />} />
          <Route path="/flashcards" element={<FlashcardsScreen />} />
          <Route path="/dictionary" element={<DictionaryScreen />} />
          <Route path="/listening" element={<PlaceholderScreen page="listening" />} />
          <Route path="/slang" element={<SlangScreen />} />
          <Route path="/favorites" element={<FavoritesScreen />} />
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
