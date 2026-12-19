import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './layout/AppShell'
import { DictionaryScreen } from './screens/DictionaryScreen'
import { FavoritesScreen } from './screens/FavoritesScreen'
import { FlashcardsScreen } from './screens/FlashcardsScreen'
import { ListeningScreen } from './screens/ListeningScreen'
import { OverviewScreen } from './screens/OverviewScreen'
import { ProfileScreen } from './screens/ProfileScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { SlangScreen } from './screens/SlangScreen'
import { LanguageProvider } from './presentation/language/LanguageContext'

export default function App() {
  return (
    <LanguageProvider>
      <HashRouter>
        <AppShell>
          <Routes>
          <Route path="/" element={<Navigate to="/overview" replace />} />
          <Route path="/overview" element={<OverviewScreen />} />
          <Route path="/flashcards" element={<FlashcardsScreen />} />
          <Route path="/dictionary" element={<DictionaryScreen />} />
          <Route path="/listening" element={<ListeningScreen />} />
          <Route path="/slang" element={<SlangScreen />} />
          <Route path="/favorites" element={<FavoritesScreen />} />
          <Route path="/settings" element={<SettingsScreen />} />
          <Route path="/profile" element={<ProfileScreen />} />
          <Route path="/hoje" element={<Navigate to="/overview" replace />} />
          <Route path="/estudar" element={<Navigate to="/flashcards" replace />} />
          <Route path="/dicionario" element={<Navigate to="/dictionary" replace />} />
          <Route path="/planner" element={<Navigate to="/overview" replace />} />
          <Route path="*" element={<Navigate to="/overview" replace />} />
          </Routes>
        </AppShell>
      </HashRouter>
    </LanguageProvider>
  )
}
