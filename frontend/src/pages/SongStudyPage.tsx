import { useState, useEffect, useRef, useMemo } from 'react';
import type { FC } from 'react';
import { useParams } from 'react-router-dom';
import YouTube from 'react-youtube';
import type { Song, StudyData, StructuredSection } from '../types/song';
import { fetchSongById, fetchStudyData } from '../utils/api';
import StatusDisplay from '../components/StatusDisplay';
import AppHeader from '../components/AppHeader';
import TabBar from '../components/TabBar';
import Switch from '../components/Switch';
import Icon from '../components/Icon';
import { usePrefs } from '../utils/prefs';
import { FONT_SIZES } from '../utils/preferences';

// The YouTubePlayer type is not a named export, so we define what we need.
interface YouTubePlayer {
  getCurrentTime(): number;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  pauseVideo(): void;
}

const SongStudyPage: FC = () => {
  const { videoId } = useParams<{ videoId: string }>();
  const [song, setSong] = useState<Song | null>(null);
  const [studyData, setStudyData] = useState<StudyData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expandedSections, setExpandedSections] = useState<Set<number>>(new Set());
  const [completedSections, setCompletedSections] = useState<Set<number>>(new Set());
  const [playingSection, setPlayingSection] = useState<number | null>(null);
  const [isPlayerPlaying, setIsPlayerPlaying] = useState<boolean>(false);
  const [playbackTimeouts, setPlaybackTimeouts] = useState<ReturnType<typeof setTimeout>[]>([]);
  const [expandedExplanations, setExpandedExplanations] = useState<Set<number>>(new Set());
  const [activeLineIndex, setActiveLineIndex] = useState<number | null>(null);
  const [activeSectionIndex, setActiveSectionIndex] = useState<number | null>(null);
  const { preferences, addToHistory } = usePrefs();
  const [showTranslations, setShowTranslations] = useState<boolean>(preferences.display.defaultTranslation);
  const historySavedRef = useRef<boolean>(false);
  const fontSizes = FONT_SIZES[preferences.display.fontSize];

  const playerRef = useRef<YouTubePlayer | null>(null);
  const contentContainerRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<Map<string, HTMLDivElement | null>>(new Map());
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Get all lines from original song for gap detection
  const allOriginalLines = useMemo(() => {
    if (!song) return [];
    return song.sections.flatMap(section => section.lines);
  }, [song]);

  // Get all covered time ranges from structured sections
  const coveredTimeRanges = useMemo(() => {
    if (!studyData) return [];
    const ranges: Array<{ start: number; end: number }> = [];
    studyData.structuredSections.forEach(section => {
      section.lines.forEach(line => {
        ranges.push({ start: line.start_ms, end: line.end_ms });
      });
    });
    return ranges;
  }, [studyData]);

  // Find lines not covered by structured sections
  const additionalContent = useMemo(() => {
    if (!studyData || allOriginalLines.length === 0) return [];
    
    return allOriginalLines.filter(line => {
      // Check if this line's time range overlaps with any covered range
      return !coveredTimeRanges.some(range => {
        // Line is covered if it overlaps with a covered range
        return (line.start_ms >= range.start && line.start_ms <= range.end) ||
               (line.end_ms >= range.start && line.end_ms <= range.end) ||
               (line.start_ms <= range.start && line.end_ms >= range.end);
      });
    });
  }, [studyData, allOriginalLines, coveredTimeRanges]);

  useEffect(() => {
    if (!videoId) return;
    historySavedRef.current = false;

    const loadData = async () => {
      try {
        // Fetch both song and study data in parallel
        const [songData, studyDataResult] = await Promise.all([
          fetchSongById(videoId),
          fetchStudyData(videoId).catch(() => null), // Gracefully handle missing study data
        ]);
        
        setSong(songData);
        setStudyData(studyDataResult);
      } catch (e) {
        if (e instanceof Error) {
          setError(`Failed to fetch data: ${e.message}`);
        } else {
          setError('An unknown error occurred.');
        }
        console.error('Failed to fetch data:', e);
      }
    };

    loadData();
  }, [videoId]);

  // Expand first section by default when study data loads
  useEffect(() => {
    if (studyData && studyData.structuredSections.length > 0 && expandedSections.size === 0) {
      setExpandedSections(new Set([0]));
      // Auto-expand explanations by default
      setExpandedExplanations(new Set([0]));
    }
  }, [studyData, expandedSections.size]);

  const onPlayerReady = (event: { target: any }) => {
    playerRef.current = event.target;
  };

  const onPlayerStateChange = (event: { data: number }) => {
    // Track player state: 1 = playing, 2 = paused, 0 = ended
    setIsPlayerPlaying(event.data === 1);
    if (event.data === 1 && !historySavedRef.current && song && videoId) {
      historySavedRef.current = true;
      addToHistory(song.title, song.artist, 'Study Mode', videoId);
    }
    
    if (event.data === 1) { // playing
      // Start checking current time and scrolling to active line
      intervalRef.current = setInterval(() => {
        if (!playerRef.current || !studyData) return;
        
        const currentTimeMs = playerRef.current.getCurrentTime() * 1000;
        
        // Find which line is currently playing across all sections
        let foundLineIndex: number | null = null;
        let foundSectionIndex: number | null = null;
        
        studyData.structuredSections.forEach((section, sectionIdx) => {
          section.lines.forEach((line, lineIdx) => {
            if (currentTimeMs >= line.start_ms && currentTimeMs <= line.end_ms) {
              foundLineIndex = lineIdx;
              foundSectionIndex = sectionIdx;
            }
          });
        });
        
        if (foundLineIndex !== null && foundSectionIndex !== null) {
          // Only update if it's a different line to avoid constant re-renders
          const lineChanged = activeLineIndex !== foundLineIndex || activeSectionIndex !== foundSectionIndex || !expandedSections.has(foundSectionIndex);
          if (lineChanged) {
            setActiveLineIndex(foundLineIndex);
            setActiveSectionIndex(foundSectionIndex);
            
            // Make sure the section is expanded
            if (foundSectionIndex !== null && !expandedSections.has(foundSectionIndex)) {
              const sectionIdx = foundSectionIndex; // Type narrowing
              setExpandedSections(new Set([sectionIdx]));
              setExpandedExplanations(prev => {
                const newSet = new Set(prev);
                newSet.add(sectionIdx);
                return newSet;
              });
            }
          }
          
          // Scroll will be handled by useEffect when activeLineIndex changes
        }
      }, 250);
    } else { // paused, ended, etc.
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      // Clear playing section when paused or ended
      if (event.data === 2 || event.data === 0) { // paused or ended
        setPlayingSection(null);
      }
    }
  };

  // Scroll to active line when it changes
  useEffect(() => {
    if (activeLineIndex === null || activeSectionIndex === null || !preferences.playback.autoscroll) return;

    const lineKey = `${activeSectionIndex}-${activeLineIndex}`;
    const lineElement = lineRefs.current.get(lineKey);
    const containerElement = contentContainerRef.current;

    if (lineElement && containerElement) {
      // Use setTimeout to ensure DOM is updated after state changes
      setTimeout(() => {
        // Calculate position relative to the scrollable container using getBoundingClientRect
        const lineRect = lineElement.getBoundingClientRect();
        const containerRect = containerElement.getBoundingClientRect();
        
        // Calculate how much we need to scroll within the container
        const scrollTop = containerElement.scrollTop;
        const lineOffsetFromContainerTop = lineRect.top - containerRect.top + scrollTop;
        
        // Scroll to position the line at the top of the container
        const targetScrollTop = lineOffsetFromContainerTop - 16; // 16px padding from top
        
        containerElement.scrollTo({
          top: Math.max(0, targetScrollTop),
          behavior: 'smooth'
        });
      }, 100); // Small delay to ensure DOM is ready
    }
  }, [activeLineIndex, activeSectionIndex, preferences.playback.autoscroll]);

  // Cleanup interval on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);


  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      playbackTimeouts.forEach(timeout => clearTimeout(timeout));
    };
  }, [playbackTimeouts]);

  const playLine = (startMs: number, endMs: number, sectionIndex?: number) => {
    if (!playerRef.current) return;
    
    // Clear any existing timeouts
    playbackTimeouts.forEach(timeout => clearTimeout(timeout));
    setPlaybackTimeouts([]);
    
    playerRef.current.seekTo(startMs / 1000, true);
    playerRef.current.playVideo();
    
    // Auto-pause at end_ms
    const duration = (endMs - startMs) / 1000;
    const timeout = setTimeout(() => {
      if (playerRef.current) {
        playerRef.current.pauseVideo();
      }
      if (sectionIndex !== undefined) {
        setPlayingSection(null);
      }
    }, duration * 1000);
    
    setPlaybackTimeouts([timeout]);
  };

  const playSection = async (section: StructuredSection, sectionIndex: number) => {
    if (!playerRef.current || section.lines.length === 0) return;
    
    // If already playing this section, pause instead
    if (playingSection === sectionIndex && isPlayerPlaying) {
      playerRef.current.pauseVideo();
      return;
    }
    
    // Clear any existing timeouts and intervals
    playbackTimeouts.forEach(timeout => clearTimeout(timeout));
    setPlaybackTimeouts([]);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    
    setPlayingSection(sectionIndex);
    setActiveLineIndex(null);
    setActiveSectionIndex(null);
    
    // Simply seek to start and play - the onPlayerStateChange handler will handle scrolling
    playerRef.current.seekTo(section.lines[0].start_ms / 1000, true);
    playerRef.current.playVideo();
    
    // Mark section as completed when we reach the end of the last line
    const lastLine = section.lines[section.lines.length - 1];
    const totalDuration = (lastLine.end_ms - section.lines[0].start_ms) / 1000;
    
    const completeTimeout = setTimeout(() => {
      setCompletedSections(prev => new Set([...prev, sectionIndex]));
      setPlayingSection(null);
      setActiveLineIndex(null);
    setActiveSectionIndex(null);
      if (playerRef.current) {
        playerRef.current.pauseVideo();
      }
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }, totalDuration * 1000);
    
    setPlaybackTimeouts([completeTimeout]);
  };

  const expandNextSection = (currentSectionIndex: number) => {
    if (!studyData) return;
    const allSections = studyData.structuredSections.length + (additionalContent.length > 0 ? 1 : 0);
    const nextIndex = currentSectionIndex + 1;
    if (nextIndex < allSections) {
      // Replace the current section with the next one (don't add to existing)
      setExpandedSections(new Set([nextIndex]));
      // Auto-expand explanation for the next section
      if (nextIndex < studyData.structuredSections.length) {
        setExpandedExplanations(prev => new Set([...prev, nextIndex]));
      }
    }
  };

  const opts = {
    height: '100%',
    width: '100%',
    playerVars: { autoplay: 0, playsinline: 1 },
  } as const;

  const sections = studyData?.structuredSections || [];
  const hasStudyData = studyData !== null;
  const expandedIndex = expandedSections.size > 0 ? Array.from(expandedSections)[0] : null;
  const currentSection = expandedIndex !== null && expandedIndex < sections.length ? sections[expandedIndex] : null;

  const pillClass = (active: boolean) =>
    `px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap flex-shrink-0 transition-colors duration-200 ${
      active ? 'bg-primary text-white' : 'bg-surface text-text-secondary border border-border'
    }`;

  const renderLine = (
    line: { spanish: string; english: string | null; explanation: string | null; start_ms: number; end_ms: number },
    lineIndex: number,
    count: number,
    isActive: boolean,
    lineKey?: string,
  ) => (
    <div
      key={lineIndex}
      ref={lineKey ? el => { lineRefs.current.set(lineKey, el); } : undefined}
      className={`pb-4 mb-4 border-l-4 transition-colors duration-200 ${lineIndex < count - 1 ? 'border-b border-b-border' : ''} ${
        isActive ? 'border-l-primary bg-primary/20 pl-3 -ml-1 rounded-lg' : 'border-l-transparent'
      }`}
    >
      <div className="flex items-start gap-3">
        <button
          onClick={() => playLine(line.start_ms, line.end_ms)}
          className="mt-1 p-2 -ml-2 text-primary flex-shrink-0"
          aria-label="Play this line"
        >
          <Icon name="play" size={20} />
        </button>
        <div className="flex-1 min-w-0">
          <p
            className={isActive ? 'text-primary font-semibold' : 'text-text-primary font-medium'}
            style={{ fontSize: fontSizes.main, marginBottom: 4 }}
          >
            {line.spanish}
          </p>
          {showTranslations && line.english && (
            <p
              className="text-text-secondary italic"
              style={{ fontSize: fontSizes.translation, lineHeight: `${fontSizes.lh.translation}px`, marginBottom: line.explanation ? 8 : 0 }}
            >
              {line.english}
            </p>
          )}
          {line.explanation && (
            <p className="text-text-muted" style={{ fontSize: fontSizes.explanation, lineHeight: `${fontSizes.lh.explanation}px` }}>
              {line.explanation}
            </p>
          )}
        </div>
      </div>
    </div>
  );

  // Study mode, laid out like the mobile app's StudyModeScreen: header, full-width video, section pills,
  // section explanation with Play All, then the study content card that scrolls on its own, then tabs.
  return (
    <div className="h-dvh flex flex-col bg-background">
      <AppHeader title={song?.title || 'Study Mode'} subtitle={song ? 'Study Mode' : undefined} backTo="/" />

      {(error || !song) ? (
        <StatusDisplay loading={!song} error={error} loadingText="Loading study data..." />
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

          {hasStudyData ? (
            <>
              <div className="py-3 flex-shrink-0">
                <div className="flex gap-2 overflow-x-auto no-scrollbar px-5">
                  {sections.map((section, index) => (
                    <button
                      key={index}
                      onClick={() => {
                        setExpandedSections(new Set([index]));
                        setExpandedExplanations(prev => new Set([...prev, index]));
                      }}
                      className={pillClass(expandedSections.has(index))}
                    >
                      {section.title}
                    </button>
                  ))}
                  {additionalContent.length > 0 && (
                    <button
                      onClick={() => setExpandedSections(new Set([sections.length]))}
                      className={pillClass(expandedSections.has(sections.length))}
                    >
                      Additional
                    </button>
                  )}
                </div>
              </div>

              {currentSection && expandedIndex !== null && (
                <div className="px-5 pb-4 flex-shrink-0">
                  {currentSection.sectionExplanation && (
                    <div className="bg-surface border border-border rounded-xl mb-4 overflow-hidden">
                      <button
                        onClick={() => {
                          const next = new Set(expandedExplanations);
                          if (next.has(expandedIndex)) next.delete(expandedIndex); else next.add(expandedIndex);
                          setExpandedExplanations(next);
                        }}
                        className="w-full flex items-center justify-between p-4 bg-primary/10"
                      >
                        <span className="text-sm font-medium text-text-primary">Section Explanation</span>
                        <Icon name={expandedExplanations.has(expandedIndex) ? 'chevron-up' : 'chevron-down'} size={20} className="text-primary" />
                      </button>
                      {expandedExplanations.has(expandedIndex) && (
                        <div className="p-4 border-t border-border max-h-[22vh] overflow-y-auto">
                          <p className="text-sm leading-6 text-text-primary">{currentSection.sectionExplanation}</p>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => playSection(currentSection, expandedIndex)}
                      className="flex items-center gap-2 px-4 py-2 bg-primary rounded-lg text-white"
                    >
                      <Icon name={playingSection === expandedIndex && isPlayerPlaying ? 'pause' : 'play'} size={20} />
                      <span className="text-sm font-medium">
                        {playingSection === expandedIndex && isPlayerPlaying ? 'Pause' : 'Play All'}
                      </span>
                    </button>
                    {completedSections.has(expandedIndex) && (
                      <button
                        onClick={() => expandNextSection(expandedIndex)}
                        className="flex items-center gap-2 px-4 py-2 bg-secondary rounded-lg text-white text-sm font-medium"
                      >
                        Next →
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="flex-1 min-h-0 px-5">
                <div className="h-full flex flex-col bg-surface border border-border rounded-xl overflow-hidden">
                  <div className="flex items-center justify-between p-5 border-b border-border flex-shrink-0">
                    <h2 className="text-lg font-semibold text-text-primary">Study Content</h2>
                    <div className="flex items-center">
                      <span className="text-sm text-text-secondary mr-2">Show translations</span>
                      <Switch checked={showTranslations} onChange={setShowTranslations} label="Show translations" />
                    </div>
                  </div>
                  <div ref={contentContainerRef} className="flex-1 min-h-0 overflow-y-auto p-5 pb-10">
                    {expandedIndex === null ? (
                      <div className="bg-surface border border-border rounded-xl p-8 text-center">
                        <p className="text-text-secondary">Select a section above to view its content</p>
                      </div>
                    ) : (
                      <div className="bg-surface border border-border rounded-xl p-4">
                        {currentSection ? (
                          currentSection.lines.map((line, lineIndex) =>
                            renderLine(
                              line,
                              lineIndex,
                              currentSection.lines.length,
                              activeLineIndex === lineIndex && playingSection === expandedIndex,
                              `${expandedIndex}-${lineIndex}`,
                            ),
                          )
                        ) : (
                          <>
                            <p className="text-sm text-text-muted mb-4 italic">
                              These lines weren't included in the structured sections above.
                            </p>
                            {additionalContent.map((line, lineIndex) =>
                              renderLine(line, lineIndex, additionalContent.length, false),
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="h-4 flex-shrink-0" />
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center px-4">
              <div className="bg-surface border border-border rounded-xl p-8 text-center">
                <p className="text-text-secondary mb-2">Study data is not available</p>
                <p className="text-sm text-text-muted">The structured study format will be available once the data is generated.</p>
              </div>
            </div>
          )}
        </>
      )}

      {videoId && <TabBar videoId={videoId} />}
    </div>
  );
};

export default SongStudyPage;
