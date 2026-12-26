import type { FC } from 'react';
import { Link } from 'react-router-dom';
import type { SongListItemProps } from '../types/components';

// Song card from the mobile app: 160px thumbnail with a play button, title (2 lines) and artist below.
const SongListItem: FC<SongListItemProps> = ({ song }) => {
  return (
    <Link
      to={`/songs/${song.videoId}`}
      className="block bg-surface border border-border rounded-2xl overflow-hidden shadow-[0_2px_8px_rgba(0,0,0,0.3)] active:opacity-80 transition-opacity"
    >
      <div className="relative w-full h-40">
        <img src={song.thumbnailUrl} alt="" loading="lazy" className="w-full h-40 object-cover" />
        <div className="absolute inset-0 bg-black/30" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-primary flex items-center justify-center shadow-[0_4px_8px_rgba(99,102,241,0.4)]">
          <span className="text-white text-xl ml-0.5 leading-none">▶</span>
        </div>
        {song.hasEnglish === false && (
          <span className="absolute top-2 left-2 px-2 py-1 rounded-full bg-black/70 text-white text-xs font-medium">Spanish only</span>
        )}
      </div>
      <div className="p-4 h-[100px]">
        <p className="text-base font-semibold text-text-primary leading-[22px] mb-1.5 line-clamp-2">{song.title}</p>
        <p className="text-sm text-text-secondary leading-[18px] truncate">{song.artist}</p>
      </div>
    </Link>
  );
};

export default SongListItem;
