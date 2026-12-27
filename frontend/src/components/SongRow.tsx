import type { FC } from 'react';
import { Link } from 'react-router-dom';
import type { SongListItemProps } from '../types/components';

// One song in the home page's list: the card from SongListItem laid on its side, so many fit on a phone screen.
const SongRow: FC<SongListItemProps> = ({ song }) => (
  <Link
    to={`/songs/${song.videoId}`}
    className="flex items-center bg-surface border border-border rounded-2xl overflow-hidden active:opacity-80 hover:bg-surface-hover transition"
  >
    <div className="relative w-32 h-18 flex-shrink-0">
      <img src={song.thumbnailUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
      <div className="absolute inset-0 bg-black/30" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-primary flex items-center justify-center">
        <span className="text-white text-sm ml-0.5 leading-none">▶</span>
      </div>
    </div>
    <div className="flex-1 min-w-0 px-3">
      <p className="text-base font-semibold text-text-primary leading-5 line-clamp-2">{song.title}</p>
      <p className="mt-0.5 text-sm text-text-secondary leading-[18px] truncate">
        {song.artist}
        {song.hasEnglish === false && <span className="text-text-muted"> · Spanish only</span>}
      </p>
    </div>
  </Link>
);

export default SongRow;
