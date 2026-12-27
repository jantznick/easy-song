// Small inline icons standing in for the Ionicons the mobile app uses.
import type { FC } from 'react';

export type IconName =
  | 'play-circle' | 'book' | 'settings' | 'settings-outline' | 'chevron-forward' | 'chevron-down' | 'chevron-up'
  | 'play' | 'pause' | 'arrow-down-circle' | 'repeat' | 'text' | 'language' | 'color-palette' | 'person' | 'school'
  | 'search' | 'close-circle';

interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
}

const Icon: FC<IconProps> = ({ name, size = 24, className = '' }) => {
  const common = { width: size, height: size, viewBox: '0 0 24 24', className, 'aria-hidden': true } as const;
  const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  switch (name) {
    case 'play-circle':
      return <svg {...common} fill="currentColor"><path fillRule="evenodd" d="M12 2a10 10 0 100 20 10 10 0 000-20zm-2 6.2v7.6a.6.6 0 00.9.5l6-3.8a.6.6 0 000-1l-6-3.8a.6.6 0 00-.9.5z" /></svg>;
    case 'book':
      return <svg {...common} fill="currentColor"><path d="M11 5.3C9.4 4.3 7.2 3.8 5 3.8c-1.1 0-2.1.1-3 .4v14.6c.9-.3 1.9-.4 3-.4 2.2 0 4.4.5 6 1.5V5.3zm2 0v14.6c1.6-1 3.8-1.5 6-1.5 1.1 0 2.1.1 3 .4V4.2c-.9-.3-1.9-.4-3-.4-2.2 0-4.4.5-6 1.5z" /></svg>;
    case 'settings':
      return <svg {...common} fill="currentColor"><path fillRule="evenodd" d="M10.3 2h3.4l.5 2.6 1.6.9 2.5-.9 1.7 2.9-2 1.7v1.8l2 1.7-1.7 2.9-2.5-.9-1.6.9-.5 2.6h-3.4l-.5-2.6-1.6-.9-2.5.9-1.7-2.9 2-1.7V9.2l-2-1.7 1.7-2.9 2.5.9 1.6-.9.5-2.6zM12 8.6a3.4 3.4 0 100 6.8 3.4 3.4 0 000-6.8z" transform="translate(0 1)" /></svg>;
    case 'settings-outline':
      return <svg {...common} {...stroke}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" /></svg>;
    case 'chevron-forward':
      return <svg {...common} {...stroke}><path d="M9 5l7 7-7 7" /></svg>;
    case 'chevron-down':
      return <svg {...common} {...stroke}><path d="M5 9l7 7 7-7" /></svg>;
    case 'chevron-up':
      return <svg {...common} {...stroke}><path d="M5 15l7-7 7 7" /></svg>;
    case 'play':
      return <svg {...common} fill="currentColor"><path d="M7 4.5v15a1 1 0 001.5.9l12-7.5a1 1 0 000-1.7l-12-7.6A1 1 0 007 4.5z" /></svg>;
    case 'pause':
      return <svg {...common} fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" /></svg>;
    case 'arrow-down-circle':
      return <svg {...common} fill="currentColor"><path fillRule="evenodd" d="M12 2a10 10 0 100 20 10 10 0 000-20zm1 5h-2v6.6l-2.3-2.3-1.4 1.4L12 17.4l4.7-4.7-1.4-1.4-2.3 2.3V7z" /></svg>;
    case 'repeat':
      return <svg {...common} {...stroke}><path d="M17 2l4 4-4 4" /><path d="M3 11v-1a4 4 0 014-4h14" /><path d="M7 22l-4-4 4-4" /><path d="M21 13v1a4 4 0 01-4 4H3" /></svg>;
    case 'text':
      return <svg {...common} fill="currentColor"><path d="M9.2 4h2.6l6 16h-2.6l-1.5-4.2H7.3L5.8 20H3.2l6-16zm-1.1 9.6h4.8L10.5 7l-2.4 6.6zM17.5 11h2l3.3 9h-2l-.8-2.3h-3.1l-.8 2.3h-1.9l3.3-9z" transform="translate(-1.5 0)" /></svg>;
    case 'language':
      return <svg {...common} {...stroke}><path d="M4 5h9M8.5 3v2M11 5c-1 4.5-3.5 7.5-7 9" /><path d="M6 9c1.2 2 3 3.6 5 4.5" /><path d="M13 21l4-9 4 9M14.5 18h5" /></svg>;
    case 'color-palette':
      return <svg {...common} fill="currentColor"><path fillRule="evenodd" d="M12 2C6.5 2 2 6.2 2 11.5S6.3 21 11.3 21c1.4 0 2.2-.8 2.2-1.9 0-.5-.2-.9-.5-1.3-.3-.3-.5-.7-.5-1.2 0-1 .8-1.7 1.8-1.7h2.2c3.2 0 5.5-2.4 5.5-5.6C22 5.3 17.5 2 12 2zM6.5 12a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm3-4a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm5 0a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm3 4a1.5 1.5 0 110-3 1.5 1.5 0 010 3z" /></svg>;
    case 'person':
      return <svg {...common} fill="currentColor"><circle cx="12" cy="7.5" r="4.5" /><path d="M12 14c-4.4 0-8 2.2-8 5v1.5c0 .3.2.5.5.5h15c.3 0 .5-.2.5-.5V19c0-2.8-3.6-5-8-5z" /></svg>;
    case 'search':
      return <svg {...common} {...stroke}><circle cx="11" cy="11" r="7" /><path d="M20.5 20.5L16 16" /></svg>;
    case 'close-circle':
      return <svg {...common} fill="currentColor"><path fillRule="evenodd" d="M12 2a10 10 0 100 20 10 10 0 000-20zM8.7 7.3L12 10.6l3.3-3.3 1.4 1.4-3.3 3.3 3.3 3.3-1.4 1.4-3.3-3.3-3.3 3.3-1.4-1.4 3.3-3.3-3.3-3.3 1.4-1.4z" /></svg>;
    case 'school':
      return <svg {...common} fill="currentColor"><path d="M12 3L1 9l11 6 9-4.9V17h2V9L12 3zM5 13.2v4L12 21l7-3.8v-4L12 17l-7-3.8z" /></svg>;
  }
};

export default Icon;
