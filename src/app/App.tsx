import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '../presentation/layout/AppShell'
import { DictionaryScreen } from '../presentation/screens/DictionaryScreen'
import { FavoritesScreen } from '../presentation/screens/FavoritesScreen'
import { FlashcardsScreen } from '../presentation/screens/FlashcardsScreen'
import { ListeningScreen } from '../presentation/screens/ListeningScreen'
import { OverviewScreen } from '../presentation/screens/OverviewScreen'
import { ProfileScreen } from '../presentation/screens/ProfileScreen'
import { SettingsScreen } from '../presentation/screens/SettingsScreen'
import { SlangScreen } from '../presentation/screens/SlangScreen'
import { LanguageProvider } from '../presentation/language/LanguageContext'
import { ServicesProvider } from './ServicesContext'

export default function App() {
  return (
    <ServicesProvider>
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
    </ServicesProvider>
  )
}
