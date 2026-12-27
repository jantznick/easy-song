import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { FC } from 'react';
import { fetchSongSections } from '../utils/api';
import type { SongSectionGroup } from '../utils/api';
import { genreRows, loadHomePlace, saveHomePlace } from '../utils/home';
import { searchSongs } from '../utils/search';
import SearchBar from '../components/SearchBar';
import SongListItem from '../components/SongListItem';
import SongRow from '../components/SongRow';
import StatusDisplay from '../components/StatusDisplay';
import UserProfileCard from '../components/UserProfileCard';

// Kept while the app is open, so coming back from a song shows the list at once.
let lastSections: SongSectionGroup[] | null = null;

// Home screen: search on top, the profile card, then every song in one list down the page.
// Genres get a sideways row above the list once they really differ from it (see genreRows).
const SongListPage: FC = () => {
  const [sections, setSections] = useState<SongSectionGroup[]>(lastSections ?? []);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(!lastSections);
  const [place] = useState(loadHomePlace);
  const [query, setQuery] = useState(place.query);
  const placeRestored = useRef(false);

  useEffect(() => {
    fetchSongSections()
      .then(data => {
        lastSections = data.filter(section => section.songs.length > 0);
        setSections(lastSections);
      })
      .catch(e => {
        console.error('Failed to fetch songs:', e);
        if (lastSections) return; // keep showing the list we have
        setError(e instanceof Error ? `Failed to fetch songs: ${e.message}. Is the backend server running?` : 'An unknown error occurred.');
      })
      .finally(() => setIsLoading(false));
  }, []);

  const songs = useMemo(() => (sections.find(section => section.id === 'all') ?? sections[0])?.songs ?? [], [sections]);
  const rows = useMemo(() => genreRows(sections, songs.length), [sections, songs]);
  const found = useMemo(() => searchSongs(songs, query), [songs, query]);
  const isSearching = query.trim() !== '';

  // Back where you were, once there is a list to scroll.
  useLayoutEffect(() => {
    if (placeRestored.current || songs.length === 0) return;
    placeRestored.current = true;
    window.scrollTo({ top: place.scroll, behavior: 'instant' });
  }, [songs, place]);

  // A layout effect, so it stops listening before the next screen resets the scroll position.
  useLayoutEffect(() => {
    const onScroll = () => { if (placeRestored.current) saveHomePlace({ scroll: window.scrollY }); };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const search = (value: string) => {
    setQuery(value);
    saveHomePlace({ query: value, scroll: 0 });
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  return (
    <main className="min-h-dvh pb-8 bg-background">
      <SearchBar value={query} onChange={search} />
      {!isSearching && <UserProfileCard />}

      <StatusDisplay loading={isLoading} loadingText="Loading songs..." error={error} />

      {!isLoading && !error && (
        <>
          <div className="flex items-baseline justify-between px-5 pt-2 pb-4 mb-4 border-b border-border">
            <h1 className="text-3xl font-bold text-text-primary">Songs</h1>
            {songs.length > 0 && (
              <p className="text-sm text-text-secondary" aria-live="polite">
                {isSearching ? `${found.length} of ${songs.length}` : songs.length}
              </p>
            )}
          </div>

          {songs.length === 0 ? (
            <div className="flex flex-col items-center py-20 px-4">
              <div className="bg-surface p-5 rounded-full mb-5 text-5xl leading-none">🎵</div>
              <p className="text-lg font-semibold text-text-primary mb-1">No songs available</p>
              <p className="text-sm text-text-muted">Check back soon for new content!</p>
            </div>
          ) : (
            <>
              {!isSearching && rows.map(section => (
                <section key={section.id} className="mb-8">
                  <h2 className="px-4 mb-3 text-2xl font-bold text-text-primary">{section.title}</h2>
                  <div className="flex gap-2 overflow-x-auto no-scrollbar px-4 snap-x snap-mandatory scroll-px-4">
                    {section.songs.map(song => (
                      <div key={song.videoId} className="w-[48vw] max-w-60 flex-shrink-0 snap-start">
                        <SongListItem song={song} />
                      </div>
                    ))}
                  </div>
                </section>
              ))}

              {!isSearching && rows.length > 0 && (
                <h2 className="px-4 mb-3 text-2xl font-bold text-text-primary">All Songs</h2>
              )}
              {found.length > 0 ? (
                <ul className="px-4 flex flex-col gap-2">
                  {found.map(song => <li key={song.videoId}><SongRow song={song} /></li>)}
                </ul>
              ) : (
                <p className="py-12 px-8 text-center text-base text-text-secondary break-words">
                  Nothing found for “{query.trim()}”
                </p>
              )}
            </>
          )}
        </>
      )}
    </main>
  );
};

export default SongListPage;
