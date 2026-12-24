// Preference shapes and defaults, the same as the mobile app (mobile/src/utils/storage.ts, fontSizes.ts).

export interface Preferences {
  playback: { autoplay: boolean; autoscroll: boolean; loop: boolean };
  display: { fontSize: 'small' | 'medium' | 'large'; defaultTranslation: boolean; theme: 'light' | 'dark' | 'system' };
}

export interface HistoryItem {
  id?: string; // on the account's items
  song: string;
  artist: string;
  mode: 'Play Mode' | 'Study Mode';
  videoId: string;
  at: string; // ISO timestamp
}

export const DEFAULT_PREFERENCES: Preferences = {
  playback: { autoplay: false, autoscroll: true, loop: false },
  display: { fontSize: 'medium', defaultTranslation: false, theme: 'dark' },
};

// Lyric text sizes in px, from mobile/src/utils/fontSizes.ts
export const FONT_SIZES = {
  small: { main: 14, translation: 12, explanation: 11, lh: { main: 20, translation: 18, explanation: 16 } },
  medium: { main: 18, translation: 16, explanation: 15, lh: { main: 26, translation: 20, explanation: 22 } },
  large: { main: 21, translation: 18, explanation: 21, lh: { main: 30, translation: 26, explanation: 24 } },
} as const;
