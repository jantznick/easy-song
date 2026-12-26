// Bottom tabs shown inside a song, as in the mobile app's SongDetailScreen, plus Words: Play, Study, Words, Settings.
import type { FC } from 'react';
import { NavLink } from 'react-router-dom';
import Icon from './Icon';
import type { IconName } from './Icon';

const TabBar: FC<{ videoId: string }> = ({ videoId }) => {
  const tabs: Array<{ to: string; label: string; icon: IconName }> = [
    { to: `/songs/${videoId}`, label: 'Play', icon: 'play-circle' },
    { to: `/songs/${videoId}/study`, label: 'Study', icon: 'book' },
    { to: `/songs/${videoId}/words`, label: 'Words', icon: 'language' },
    { to: `/songs/${videoId}/settings`, label: 'Settings', icon: 'settings' },
  ];
  return (
    <nav
      className="flex flex-shrink-0 bg-surface border-t border-border pt-3"
      style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 12px)', minHeight: 72 }}
    >
      {tabs.map(tab => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end
          replace
          className={({ isActive }) =>
            `flex-1 flex flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
              isActive ? 'text-primary' : 'text-text-secondary'
            }`
          }
        >
          <Icon name={tab.icon} size={24} className="mt-1" />
          <span>{tab.label}</span>
        </NavLink>
      ))}
    </nav>
  );
};

export default TabBar;
