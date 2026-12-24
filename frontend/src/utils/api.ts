// src/utils/api.ts

import type { Song, SongSummary, StudyData } from "../types/song";

// Configuration: Set to 'api' for Express backend, or 'static' for S3/static file hosting
export const API_MODE: 'api' | 'static' = (import.meta.env.VITE_API_MODE as 'api' | 'static') || 'api';

// For static mode, set your S3/block storage domain here
// Example: 'https://your-bucket.s3.amazonaws.com' or 'https://cdn.yourdomain.com'
const STATIC_BASE_URL = import.meta.env.VITE_STATIC_BASE_URL || '';

// Use the current hostname so it works on local network
// In development, this will be localhost or your local IP
// In production, this will be your domain
const getApiUrl = () => {
  if (API_MODE === 'static') {
    if (!STATIC_BASE_URL) {
      throw new Error('VITE_STATIC_BASE_URL must be set when using static mode');
    }
    return STATIC_BASE_URL;
  }
  
  // Same-origin or custom API address, e.g. VITE_API_BASE_URL=/api behind a reverse proxy
  if (import.meta.env.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL as string;
  }

  const hostname = window.location.hostname;
  // If accessing via localhost, use localhost for API
  // Otherwise use the same hostname (for network access)
  return `http://${hostname}:3001/api`;
};

const BASE_URL = getApiUrl();

export const SIGNED_OUT_EVENT = 'easysong:signed-out';

/** fetch() with the session cookie; when the server says you're signed out, the app shows the sign-in. */
export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  if (API_MODE === 'static') return fetch(`${BASE_URL}${path}`, init);
  const response = await fetch(`${BASE_URL}${path}`, { credentials: 'include', ...init });
  if (response.status === 401) window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
  return response;
}

/**
 * Fetches a list of all available songs.
 * @returns A promise that resolves to an array of SongSummary objects.
 */
export const fetchSongs = async (): Promise<SongSummary[]> => {
    if (API_MODE === 'static') {
        // In static mode, fetch from songs-list.json
        const response = await apiFetch('/songs-list.json');
        if (!response.ok) {
            throw new Error(`Network response was not ok (${response.status})`);
        }
        return response.json();
    }
    
    // API mode: use the dynamic endpoint
    const response = await apiFetch('/songs');
    if (!response.ok) {
        throw new Error(`Network response was not ok (${response.status})`);
    }
    return response.json();
};

/**
 * Fetches the full data for a single song by its videoId.
 * @param videoId The ID of the song to fetch.
 * @returns A promise that resolves to a full Song object.
 */
export const fetchSongById = async (videoId: string): Promise<Song> => {
    const url = API_MODE === 'static' 
        ? `/songs/${videoId}.json`
        : `/songs/${videoId}`;
    
    const response = await apiFetch(url);
    if (!response.ok) {
        throw new Error(`Song not found or network error (${response.status})`);
    }
    return response.json();
};

/**
 * Fetches the study data for a single song by its videoId.
 * @param videoId The ID of the song to fetch study data for.
 * @returns A promise that resolves to a StudyData object, or null if study data doesn't exist.
 */
export const fetchStudyData = async (videoId: string): Promise<StudyData | null> => {
    const url = API_MODE === 'static'
        ? `/study/${videoId}.json`
        : `/songs/${videoId}/study`;
    
    const response = await apiFetch(url);
    if (response.status === 404) {
        return null; // Study data doesn't exist, return null
    }
    if (!response.ok) {
        throw new Error(`Failed to fetch study data (${response.status})`);
    }
    return response.json();
};

export interface SongSectionGroup {
    id: string;
    title: string;
    songs: SongSummary[];
}

/**
 * Fetches songs grouped into rows ("All Songs", then one per genre), as the mobile app shows them.
 * Falls back to a single "All Songs" row when the backend (or static mode) has no sections.
 */
export const fetchSongSections = async (): Promise<SongSectionGroup[]> => {
    if (API_MODE === 'api') {
        const response = await apiFetch('/songs?format=sections');
        if (response.ok) {
            const data = await response.json();
            if (data && Array.isArray(data.sections)) {
                return data.sections as SongSectionGroup[];
            }
            if (Array.isArray(data)) {
                return [{ id: 'all', title: 'All Songs', songs: data as SongSummary[] }];
            }
        }
    }
    return [{ id: 'all', title: 'All Songs', songs: await fetchSongs() }];
};
