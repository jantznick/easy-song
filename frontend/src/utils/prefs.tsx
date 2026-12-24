// Settings and song history for the web app. With accounts on (the backend has a sign-in set up) they are
// saved on the account; without, in this browser (localStorage).
// Same shape and defaults as the mobile app (mobile/src/utils/storage.ts), so the two behave alike.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import SignInPage from '../pages/SignInPage';
import StatusDisplay from '../components/StatusDisplay';
import {
  SIGNED_OUT_EVENT, addAccountHistory, fetchAccountHistory, fetchAccountPreferences, fetchSession, importBrowserData, saveAccountPreferences,
} from './account';
import type { AccountHistory, AccountUser } from './account';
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

function store(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode: keep in memory */ }
}

const withDefaults = (stored: Partial<Preferences> | null): Preferences => ({
  playback: { ...DEFAULT_PREFERENCES.playback, ...stored?.playback },
  display: { ...DEFAULT_PREFERENCES.display, ...stored?.display },
});

function countHistory(items: HistoryItem[]): AccountHistory {
  const play = items.filter(item => item.mode === 'Play Mode').length;
  return { items, total: items.length, play, study: items.length - play };
}

function loadLocalHistory(): HistoryItem[] {
  const items = load<HistoryItem[]>(HISTORY_KEY, []);
  return Array.isArray(items) ? items : [];
}

/** Moves what this browser saved before accounts existed into the account. Kept here until that has worked. */
async function moveBrowserDataToAccount() {
  const preferences = load<unknown>(PREFS_KEY, null);
  const history = loadLocalHistory();
  if (!preferences && !history.length) return;
  try {
    await importBrowserData({ preferences: preferences ?? undefined, history });
    localStorage.removeItem(PREFS_KEY);
    localStorage.removeItem(HISTORY_KEY);
  } catch (e) {
    console.error('Could not copy this browser\'s settings and history yet; will try again next time:', e);
  }
}

type Status = 'loading' | 'error' | 'signed-out' | 'ready';

interface PrefsContextValue {
  user: AccountUser | null; // null when this server has no accounts
  preferences: Preferences;
  setPlayback: <K extends keyof Preferences['playback']>(key: K, value: Preferences['playback'][K]) => void;
  setDisplay: <K extends keyof Preferences['display']>(key: K, value: Preferences['display'][K]) => void;
  history: AccountHistory;
  addToHistory: (song: string, artist: string, mode: HistoryItem['mode'], videoId: string) => void;
  isDark: boolean;
}

const PrefsContext = createContext<PrefsContextValue | undefined>(undefined);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<AccountUser | null>(null);
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [history, setHistory] = useState<AccountHistory>(() => countHistory([]));
  const saving = useRef<Promise<unknown>>(Promise.resolve());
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

  const loadAll = useCallback(async () => {
    try {
      const session = await fetchSession();
      if (session.kind === 'signed-out') return setStatus('signed-out');
      if (session.kind === 'local') {
        setPreferences(withDefaults(load<Partial<Preferences> | null>(PREFS_KEY, null)));
        setHistory(countHistory(loadLocalHistory()));
      } else {
        await moveBrowserDataToAccount();
        const [savedPreferences, savedHistory] = await Promise.all([fetchAccountPreferences(), fetchAccountHistory()]);
        setPreferences(withDefaults(savedPreferences));
        setHistory(savedHistory);
        setUser(session.user);
      }
      setStatus('ready');
    } catch (e) {
      console.error('Could not load your account:', e);
      setStatus(current => (current === 'signed-out' ? current : 'error'));
    }
  }, []);

  useEffect(() => {
    const onSignedOut = () => setStatus('signed-out');
    window.addEventListener(SIGNED_OUT_EVENT, onSignedOut);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request, not during the effect
    void loadAll();
    return () => window.removeEventListener(SIGNED_OUT_EVENT, onSignedOut);
  }, [loadAll]);

  const theme = preferences.display.theme;
  const isDark = theme === 'system' ? systemDark : theme === 'dark';

  useEffect(() => {
    document.documentElement.classList.toggle('light', !isDark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#0F172A' : '#FAFBFC');
  }, [isDark]);

  const change = useCallback((group: 'playback' | 'display', key: string, value: unknown) => {
    setPreferences(prev => {
      const next = { ...prev, [group]: { ...prev[group], [key]: value } };
      if (!user) store(PREFS_KEY, next);
      return next;
    });
    if (!user) return;
    // One save at a time, in order; if one fails, show what the account really has.
    saving.current = saving.current
      .then(() => saveAccountPreferences({ [group]: { [key]: value } }))
      .catch(e => {
        console.error('Could not save the setting:', e);
        return fetchAccountPreferences().then(saved => setPreferences(withDefaults(saved))).catch(() => {});
      });
  }, [user]);

  const setPlayback = useCallback<PrefsContextValue['setPlayback']>((key, value) => change('playback', key, value), [change]);
  const setDisplay = useCallback<PrefsContextValue['setDisplay']>((key, value) => change('display', key, value), [change]);

  const addToHistory = useCallback<PrefsContextValue['addToHistory']>((song, artist, mode, videoId) => {
    const add = (item: HistoryItem) => setHistory(prev => {
      if (item.id && prev.items.some(existing => existing.id === item.id)) return prev; // played again within minutes
      return {
        items: [item, ...prev.items].slice(0, HISTORY_MAX),
        total: prev.total + 1,
        play: prev.play + (mode === 'Play Mode' ? 1 : 0),
        study: prev.study + (mode === 'Study Mode' ? 1 : 0),
      };
    });
    if (user) {
      addAccountHistory({ mode, videoId }).then(add).catch(e => console.error('Could not save to your history:', e));
      return;
    }
    const item = { song, artist, mode, videoId, at: new Date().toISOString() };
    store(HISTORY_KEY, [item, ...loadLocalHistory()].slice(0, HISTORY_MAX));
    setHistory(prev => countHistory([item, ...prev.items].slice(0, HISTORY_MAX)));
  }, [user]);

  const value = useMemo(
    () => ({ user, preferences, setPlayback, setDisplay, history, addToHistory, isDark }),
    [user, preferences, setPlayback, setDisplay, history, addToHistory, isDark],
  );

  if (status === 'signed-out') return <SignInPage />;
  if (status === 'loading') return <main className="min-h-dvh flex bg-background"><StatusDisplay loading /></main>;
  if (status === 'error') {
    return (
      <main className="min-h-dvh flex flex-col items-center justify-center px-8 text-center bg-background">
        <p className="text-lg font-semibold text-text-primary mb-2">Easy Song can't reach the server</p>
        <p className="text-base text-text-secondary mb-8">Check that you're on the home network, then try again.</p>
        <button
          onClick={() => { setStatus('loading'); void loadAll(); }}
          className="w-full max-w-xs py-3 rounded-full bg-primary text-white text-base font-semibold"
        >
          Try again
        </button>
      </main>
    );
  }

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePrefs(): PrefsContextValue {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error('usePrefs must be used inside PrefsProvider');
  return ctx;
}
