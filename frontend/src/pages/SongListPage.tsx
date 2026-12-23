import { useEffect, useState } from 'react';
import type { FC } from 'react';
import { fetchSongSections } from '../utils/api';
import type { SongSectionGroup } from '../utils/api';
import SongListItem from '../components/SongListItem';
import StatusDisplay from '../components/StatusDisplay';
import UserProfileCard from '../components/UserProfileCard';

// Home screen, laid out like the mobile app's SongListScreen: profile card, "Songs" header,
// then one horizontally scrolling row per section (All Songs, then each genre).
const SongListPage: FC = () => {
  const [sections, setSections] = useState<SongSectionGroup[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    fetchSongSections()
      .then(data => setSections(data.filter(section => section.songs.length > 0)))
      .catch(e => {
        setError(e instanceof Error ? `Failed to fetch songs: ${e.message}. Is the backend server running?` : 'An unknown error occurred.');
        console.error('Failed to fetch songs:', e);
      })
      .finally(() => setIsLoading(false));
  }, []);

  return (
    <main className="min-h-dvh pb-8 bg-background">
      <UserProfileCard />

      <StatusDisplay loading={isLoading} loadingText="Loading songs..." error={error} />

      {!isLoading && !error && (
        <>
          <div className="px-5 pt-2 pb-4 mb-2 border-b border-border">
            <h1 className="text-3xl font-bold text-text-primary">Songs</h1>
          </div>

          {sections.length === 0 ? (
            <div className="flex flex-col items-center py-20 px-4">
              <div className="bg-surface p-5 rounded-full mb-5 text-5xl leading-none">🎵</div>
              <p className="text-lg font-semibold text-text-primary mb-1">No songs available</p>
              <p className="text-sm text-text-muted">Check back soon for new content!</p>
            </div>
          ) : (
            sections.map(section => (
              <section key={section.id} className="mb-8">
                <h2 className="px-4 mb-3 text-2xl font-bold text-text-primary">
                  {section.id === 'all' || section.title === 'all' ? 'All Songs' : section.title}
                </h2>
                <div className="flex gap-2 overflow-x-auto no-scrollbar px-4 snap-x snap-mandatory scroll-px-4">
                  {section.songs.map(song => (
                    <div key={song.videoId} className="w-[48vw] max-w-60 flex-shrink-0 snap-start">
                      <SongListItem song={song} />
                    </div>
                  ))}
                </div>
              </section>
            ))
          )}
        </>
      )}
    </main>
  );
};

export default SongListPage;
