// Talks to the backend about who is signed in and what is saved on their account.
import { API_MODE, SIGNED_OUT_EVENT, apiFetch } from './api';
import type { HistoryItem, Preferences } from './preferences';

export interface AccountUser { id: string; name: string; email: string }

export type Session =
  | { kind: 'local' } // no accounts on this server: everything stays in the browser
  | { kind: 'signed-out' }
  | { kind: 'signed-in'; user: AccountUser };

export interface AccountHistory { items: HistoryItem[]; total: number; play: number; study: number }

const HISTORY_PAGE_SIZE = 200;

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await apiFetch(path, init);
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json();
}

const send = (method: string, body?: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body),
});

export async function fetchSession(): Promise<Session> {
  if (API_MODE === 'static') return { kind: 'local' };
  const response = await apiFetch('/auth/session');
  if (response.status === 404) return { kind: 'local' }; // an older backend
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  const { oidc, user } = (await response.json()) as { oidc: boolean; user: AccountUser | null };
  if (!oidc) return { kind: 'local' };
  return user ? { kind: 'signed-in', user } : { kind: 'signed-out' };
}

type ServerHistoryItem = Omit<HistoryItem, 'at'> & { id: string; playedAt: string };
const toItem = ({ id, song, artist, mode, videoId, playedAt }: ServerHistoryItem): HistoryItem => ({ id, song, artist, mode, videoId, at: playedAt });

export const fetchAccountPreferences = () => json<Preferences>('/user/preferences');

export const saveAccountPreferences = (change: { playback?: Partial<Preferences['playback']>; display?: Partial<Preferences['display']> }) =>
  json<Preferences>('/user/preferences', send('PUT', change));

export async function fetchAccountHistory(): Promise<AccountHistory> {
  const data = await json<{ items: ServerHistoryItem[]; totalCount: number; playModeCount: number; studyModeCount: number }>(
    `/history?pageSize=${HISTORY_PAGE_SIZE}`,
  );
  return { items: data.items.map(toItem), total: data.totalCount, play: data.playModeCount, study: data.studyModeCount };
}

export const addAccountHistory = async (item: Pick<HistoryItem, 'mode' | 'videoId'>) =>
  toItem(await json<ServerHistoryItem>('/history', send('POST', item)));

/** Adds what this browser saved before sign-in to the account; the account's own settings win. */
export const importBrowserData = (data: { preferences?: unknown; history: unknown[] }) => json('/user/import', send('POST', data));

const LAST_TRY_KEY = 'easysong:sign_in_tried';

/** Off to the sign-in page and back to where you are now. */
export function goToSignIn(): void {
  try { sessionStorage.setItem(LAST_TRY_KEY, String(Date.now())); } catch { /* private mode */ }
  const params = new URLSearchParams(window.location.search);
  params.delete('signin');
  const query = params.toString();
  window.location.assign(`/api/auth/oidc/start?return=${encodeURIComponent(window.location.pathname + (query ? `?${query}` : ''))}`);
}

/** False right after a try, so a sign-in that doesn't stick shows a button instead of going round in circles. */
export function mayGoToSignInByItself(): boolean {
  if (new URLSearchParams(window.location.search).has('signin')) return false;
  try {
    return Date.now() - Number(sessionStorage.getItem(LAST_TRY_KEY) || 0) > 30_000;
  } catch {
    return false;
  }
}

export async function signOut(): Promise<void> {
  await apiFetch('/auth/logout', { method: 'POST' });
  window.location.assign('/?signin=out');
}

export { SIGNED_OUT_EVENT };
