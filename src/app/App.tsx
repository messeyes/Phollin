import { lazy, Suspense } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '../presentation/layout/AppShell'
import { LanguageProvider } from '../presentation/language/LanguageContext'
import { ServicesProvider } from './ServicesContext'
import { messages } from '../presentation/i18n'

const OverviewScreen = lazy(() =>
  import('../presentation/screens/OverviewScreen').then((module) => ({
    default: module.OverviewScreen,
  })),
)
const FlashcardsScreen = lazy(() =>
  import('../presentation/screens/FlashcardsScreen').then((module) => ({
    default: module.FlashcardsScreen,
  })),
)
const DictionaryScreen = lazy(() =>
  import('../presentation/screens/DictionaryScreen').then((module) => ({
    default: module.DictionaryScreen,
  })),
)
const ListeningScreen = lazy(() =>
  import('../presentation/screens/ListeningScreen').then((module) => ({
    default: module.ListeningScreen,
  })),
)
const SlangScreen = lazy(() =>
  import('../presentation/screens/SlangScreen').then((module) => ({
    default: module.SlangScreen,
  })),
)
const FavoritesScreen = lazy(() =>
  import('../presentation/screens/FavoritesScreen').then((module) => ({
    default: module.FavoritesScreen,
  })),
)
const SettingsScreen = lazy(() =>
  import('../presentation/screens/SettingsScreen').then((module) => ({
    default: module.SettingsScreen,
  })),
)
const ProfileScreen = lazy(() =>
  import('../presentation/screens/ProfileScreen').then((module) => ({
    default: module.ProfileScreen,
  })),
)
const TrailScreen = lazy(() =>
  import('../presentation/screens/TrailScreen').then((module) => ({
    default: module.TrailScreen,
  })),
)
const KanaScreen = lazy(() =>
  import('../presentation/screens/KanaScreen').then((module) => ({
    default: module.KanaScreen,
  })),
)
const KanaLessonScreen = lazy(() =>
  import('../presentation/screens/KanaLessonScreen').then((module) => ({
    default: module.KanaLessonScreen,
  })),
)
const KanaQuizScreen = lazy(() =>
  import('../presentation/screens/KanaQuizScreen').then((module) => ({
    default: module.KanaQuizScreen,
  })),
)
const KanaPairScreen = lazy(() =>
  import('../presentation/screens/KanaPairScreen').then((module) => ({
    default: module.KanaPairScreen,
  })),
)
const KanjiScreen = lazy(() =>
  import('../presentation/screens/KanjiScreen').then((module) => ({
    default: module.KanjiScreen,
  })),
)
const KanjiDetailScreen = lazy(() =>
  import('../presentation/screens/KanjiDetailScreen').then((module) => ({
    default: module.KanjiDetailScreen,
  })),
)
const KanjiLessonScreen = lazy(() =>
  import('../presentation/screens/KanjiLessonScreen').then((module) => ({
    default: module.KanjiLessonScreen,
  })),
)
const KanjiReviewScreen = lazy(() =>
  import('../presentation/screens/KanjiReviewScreen').then((module) => ({
    default: module.KanjiReviewScreen,
  })),
)
const WritingScreen = lazy(() =>
  import('../presentation/screens/WritingScreen').then((module) => ({
    default: module.WritingScreen,
  })),
)
const PracticeScreen = lazy(() =>
  import('../presentation/screens/PracticeScreen').then((module) => ({
    default: module.PracticeScreen,
  })),
)
const ReviewScreen = lazy(() =>
  import('../presentation/screens/ReviewScreen').then((module) => ({
    default: module.ReviewScreen,
  })),
)

export default function App() {
  return (
    <ServicesProvider>
      <LanguageProvider>
        <HashRouter>
          <AppShell>
            <Suspense fallback={<p className="panel empty-note">{messages.dictionary.loading}</p>}>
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
                <Route path="/trail" element={<TrailScreen />} />
                <Route path="/trail/kana/:script" element={<KanaScreen />} />
                <Route path="/trail/kana/:script/lesson/:lessonId" element={<KanaLessonScreen />} />
                <Route path="/trail/kana/:script/quiz/:lessonId" element={<KanaQuizScreen />} />
                <Route path="/trail/kana/:script/pair" element={<KanaPairScreen />} />
                <Route path="/trail/kanji" element={<KanjiScreen />} />
                <Route path="/trail/kanji/review" element={<KanjiReviewScreen />} />
                <Route
                  path="/trail/kanji/lesson/:level/:lessonId"
                  element={<KanjiLessonScreen />}
                />
                <Route path="/trail/kanji/:character" element={<KanjiDetailScreen />} />
                <Route path="/trail/writing/:character" element={<WritingScreen />} />
                <Route path="/trail/practice" element={<PracticeScreen />} />
                <Route path="/trail/review" element={<ReviewScreen />} />
                <Route path="/hoje" element={<Navigate to="/overview" replace />} />
                <Route path="/estudar" element={<Navigate to="/flashcards" replace />} />
                <Route path="/dicionario" element={<Navigate to="/dictionary" replace />} />
                <Route path="/planner" element={<Navigate to="/overview" replace />} />
                <Route path="*" element={<Navigate to="/overview" replace />} />
              </Routes>
            </Suspense>
          </AppShell>
        </HashRouter>
      </LanguageProvider>
    </ServicesProvider>
  )
}
