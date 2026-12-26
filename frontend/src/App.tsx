import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import SongListPage from './pages/SongListPage';
import SongPlayerPage from './pages/SongPlayerPage';
import SongStudyPage from './pages/SongStudyPage';
import SettingsPage from './pages/SettingsPage';
import HistoryPage from './pages/HistoryPage';
import { PrefsProvider } from './utils/prefs';
import './styles/index.css';

// Loaded when the Words tab is opened, because it brings the word list with it.
const SongWordsPage = lazy(() => import('./pages/SongWordsPage'));

function App() {
  return (
    <PrefsProvider>
      <Routes>
        <Route path="/" element={<SongListPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/songs/:videoId" element={<SongPlayerPage />} />
        <Route path="/songs/:videoId/study" element={<SongStudyPage />} />
        <Route path="/songs/:videoId/words" element={<Suspense fallback={null}><SongWordsPage /></Suspense>} />
        <Route path="/songs/:videoId/settings" element={<SettingsPage />} />
      </Routes>
    </PrefsProvider>
  );
}

export default App;
