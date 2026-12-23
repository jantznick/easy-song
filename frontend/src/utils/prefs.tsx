// Settings and song history for the web app, kept in this browser (localStorage).
// Same shape and defaults as the mobile app (mobile/src/utils/storage.ts), so the two behave alike.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { DEFAULT_PREFERENCES } from './preferences';
import type { Preferences, HistoryItem } from './preferences';

const PREFS_KEY = 'easysong:user_preferences';
const HISTORY_KEY = 'easysong:song_history';
const HISTORY_MAX = 200;

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function loadPreferences(): Preferences {
  const stored = load<Partial<Preferences>>(PREFS_KEY, {});
  return {
    playback: { ...DEFAULT_PREFERENCES.playback, ...stored.playback },
    display: { ...DEFAULT_PREFERENCES.display, ...stored.display },
  };
}

interface PrefsContextValue {
  preferences: Preferences;
  setPlayback: <K extends keyof Preferences['playback']>(key: K, value: Preferences['playback'][K]) => void;
  setDisplay: <K extends keyof Preferences['display']>(key: K, value: Preferences['display'][K]) => void;
  history: HistoryItem[];
  addToHistory: (song: string, artist: string, mode: HistoryItem['mode'], videoId: string) => void;
  isDark: boolean;
}

const PrefsContext = createContext<PrefsContextValue | undefined>(undefined);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<Preferences>(loadPreferences);
  const [history, setHistory] = useState<HistoryItem[]>(() => load<HistoryItem[]>(HISTORY_KEY, []));
  const [systemDark, setSystemDark] = useState<boolean>(
    () => !window.matchMedia || !window.matchMedia('(prefers-color-scheme: light)').matches,
  );

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = () => setSystemDark(!mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const theme = preferences.display.theme;
  const isDark = theme === 'system' ? systemDark : theme === 'dark';

  useEffect(() => {
    document.documentElement.classList.toggle('light', !isDark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#0F172A' : '#FAFBFC');
  }, [isDark]);

  const save = (next: Preferences) => {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(next)); } catch { /* private mode: keep in memory */ }
    return next;
  };

  const setPlayback = useCallback<PrefsContextValue['setPlayback']>((key, value) => {
    setPreferences(prev => save({ ...prev, playback: { ...prev.playback, [key]: value } }));
  }, []);

  const setDisplay = useCallback<PrefsContextValue['setDisplay']>((key, value) => {
    setPreferences(prev => save({ ...prev, display: { ...prev.display, [key]: value } }));
  }, []);

  const addToHistory = useCallback<PrefsContextValue['addToHistory']>((song, artist, mode, videoId) => {
    setHistory(prev => {
      const next = [{ song, artist, mode, videoId, at: new Date().toISOString() }, ...prev].slice(0, HISTORY_MAX);
      try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ preferences, setPlayback, setDisplay, history, addToHistory, isDark }),
    [preferences, setPlayback, setDisplay, history, addToHistory, isDark],
  );

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePrefs(): PrefsContextValue {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error('usePrefs must be used inside PrefsProvider');
  return ctx;
}
