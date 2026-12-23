import { useState, useEffect, useRef, useMemo } from 'react';
import type { FC } from 'react';
import { useParams } from 'react-router-dom';
import YouTube from 'react-youtube';
import type { Song } from '../types/song';
import { fetchSongById } from '../utils/api';
import StatusDisplay from '../components/StatusDisplay';
import AppHeader from '../components/AppHeader';
import TabBar from '../components/TabBar';
import Switch from '../components/Switch';
import { usePrefs } from '../utils/prefs';
import { FONT_SIZES } from '../utils/preferences';

// The YouTubePlayer type is not a named export, so we define what we need.
interface YouTubePlayer {
  getCurrentTime(): number;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  playVideo(): void;
}

// Play mode, laid out like the mobile app's PlayModeScreen: header, full-width video, song name,
// then a lyrics card that scrolls on its own, and the Play / Study / Settings tabs at the bottom.
const SongPlayerPage: FC = () => {
  const { videoId } = useParams<{ videoId: string }>();
  const { preferences, addToHistory } = usePrefs();
  const [song, setSong] = useState<Song | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeLineIndex, setActiveLineIndex] = useState<number | null>(null);
  const [showTranslations, setShowTranslations] = useState<boolean>(preferences.display.defaultTranslation);

  const playerRef = useRef<YouTubePlayer | null>(null);
  const lyricsContainerRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<(HTMLLIElement | null)[]>([]);
  const intervalRef = useRef<number | null>(null);
  const historySavedRef = useRef<boolean>(false);

  const fontSizes = FONT_SIZES[preferences.display.fontSize];

  const allLines = useMemo(() => {
    if (!song) return [];
    return song.sections.flatMap(section => section.lines);
  }, [song]);

  useEffect(() => {
    if (!videoId) return;
    historySavedRef.current = false;

    const getSong = async () => {
      try {
        const data = await fetchSongById(videoId);
        setSong(data);
      } catch (e) {
        if (e instanceof Error) {
            setError(`Failed to fetch song: ${e.message}`);
        } else {
            setError('An unknown error occurred.');
        }
        console.error('Failed to fetch song:', e);
      }
    };

    getSong();

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [videoId]);

  useEffect(() => {
    if (activeLineIndex === null || !preferences.playback.autoscroll) return;

    const activeLineEl = lineRefs.current[activeLineIndex];
    const containerEl = lyricsContainerRef.current;

    if (activeLineEl && containerEl) {
      // Scroll the lyrics box (not the page) so the active line sits near its top
      const lineRect = activeLineEl.getBoundingClientRect();
      const containerRect = containerEl.getBoundingClientRect();
      const lineOffsetFromContainerTop = lineRect.top - containerRect.top + containerEl.scrollTop;
      containerEl.scrollTo({
        top: Math.max(0, lineOffsetFromContainerTop - 16),
        behavior: 'smooth'
      });
    }
  }, [activeLineIndex, preferences.playback.autoscroll]);

  const onPlayerReady = (event: { target: any }) => {
    playerRef.current = event.target;
  };

  const onPlayerStateChange = (event: { data: number }) => {
    if (event.data === 1) { // playing
      if (!historySavedRef.current && song && videoId) {
        historySavedRef.current = true;
        addToHistory(song.title, song.artist, 'Play Mode', videoId);
      }
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = setInterval(() => {
        if (!playerRef.current) return;
        const currentTimeMs = playerRef.current.getCurrentTime() * 1000;
        const currentLineIndex = allLines.findIndex(line => currentTimeMs >= line.start_ms && currentTimeMs <= line.end_ms);

        if (currentLineIndex !== -1) {
            setActiveLineIndex(currentLineIndex);
        }
      }, 250);
    } else { // paused, ended, etc.
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (event.data === 0 && preferences.playback.loop && playerRef.current) {
        playerRef.current.seekTo(0, true);
        playerRef.current.playVideo();
      }
    }
  };

  const opts = {
    height: '100%',
    width: '100%',
    playerVars: { autoplay: preferences.playback.autoplay ? 1 : 0, playsinline: 1 },
  } as const;

  return (
    <div className="h-dvh flex flex-col bg-background">
      <AppHeader title={song?.title || 'Play Mode'} subtitle={song ? 'Play Mode' : undefined} backTo="/" />

      {(error || !song) ? (
        <StatusDisplay loading={!song} error={error} loadingText="Loading song..." />
      ) : (
        <>
          <div className="aspect-video w-full bg-black flex-shrink-0">
            <YouTube
              videoId={song.videoId}
              opts={opts}
              className="w-full h-full"
              onReady={onPlayerReady}
              onStateChange={onPlayerStateChange}
            />
          </div>

          <div className="px-5 py-6 flex-shrink-0 overflow-x-auto no-scrollbar whitespace-nowrap">
            <span className="text-base font-semibold text-text-primary mr-2">{song.title}</span>
            <span className="text-sm text-text-secondary">• {song.artist}</span>
          </div>

          <div className="flex-1 min-h-0 px-5">
            <div className="h-full flex flex-col bg-surface border border-border rounded-xl overflow-hidden">
              <div className="flex items-center justify-between p-5 border-b border-border flex-shrink-0">
                <h2 className="text-lg font-semibold text-text-primary">Lyrics</h2>
                <div className="flex items-center">
                  <span className="text-sm text-text-secondary mr-2">Show translations</span>
                  <Switch checked={showTranslations} onChange={setShowTranslations} label="Show translations" />
                </div>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto p-5 pb-10" ref={lyricsContainerRef}>
                <ul>
                  {allLines.map((line, index) => {
                    const isActive = activeLineIndex === index;
                    return (
                      <li
                        key={index}
                        ref={el => { lineRefs.current[index] = el; }}
                        className={`mb-3 p-4 rounded-lg cursor-pointer border-l-4 transition-colors duration-200 ${
                          isActive ? 'border-primary bg-primary/20 shadow-[0_2px_8px_rgba(99,102,241,0.1)]' : 'border-transparent'
                        }`}
                        onClick={() => {
                          if (playerRef.current) {
                            playerRef.current.seekTo(line.start_ms / 1000, true);
                            playerRef.current.playVideo();
                          }
                        }}
                      >
                        <p
                          className={isActive ? 'text-primary font-semibold' : 'text-text-secondary'}
                          style={{
                            fontSize: fontSizes.main,
                            lineHeight: `${fontSizes.lh.main}px`,
                            marginBottom: showTranslations && line.english ? 4 : 0,
                          }}
                        >
                          {line.spanish}
                        </p>
                        {showTranslations && line.english && (
                          <p
                            className="text-text-muted italic"
                            style={{ fontSize: fontSizes.translation, lineHeight: `${fontSizes.lh.translation}px` }}
                          >
                            {line.english}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </div>
          <div className="h-4 flex-shrink-0" />
        </>
      )}

      {videoId && <TabBar videoId={videoId} />}
    </div>
  );
};

export default SongPlayerPage;
