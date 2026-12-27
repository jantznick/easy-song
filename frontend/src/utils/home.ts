// What the home page remembers while you're inside a song: the search and how far down you were.
// Kept for this tab only (sessionStorage), so opening the app fresh starts at the top.
import type { SongSectionGroup } from './api';

const KEY = 'easysong:home';

export interface HomePlace { query: string; scroll: number }

export function loadHomePlace(): HomePlace {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Partial<HomePlace>;
    return { query: String(saved.query ?? ''), scroll: Number(saved.scroll) || 0 };
  } catch {
    return { query: '', scroll: 0 };
  }
}

export function saveHomePlace(change: Partial<HomePlace>): void {
  try { sessionStorage.setItem(KEY, JSON.stringify({ ...loadHomePlace(), ...change })); } catch { /* private mode */ }
}

/**
 * The genre rows worth showing above the full list: at least a few songs, and not most of the list again.
 * (Songs without a genre all come back as "Latin", which made that row a copy of All Songs.)
 */
export function genreRows(sections: SongSectionGroup[], total: number): SongSectionGroup[] {
  return sections.filter(section => section.id !== 'all' && section.songs.length >= 4 && section.songs.length <= total / 2);
}
