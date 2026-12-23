import type { FC } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import { usePrefs } from '../utils/prefs';

// Card at the top of the song list, as in the mobile app: who you are, a settings button, and counts
// from your song history. The web app has no accounts, so it shows the app's signed-out "Guest User".
const UserProfileCard: FC = () => {
  const { history } = usePrefs();
  const playCount = history.filter(item => item.mode === 'Play Mode').length;
  const studyCount = history.filter(item => item.mode === 'Study Mode').length;
  const stats = [
    { value: history.length, label: 'Songs Learned' },
    { value: playCount, label: 'Play Mode' },
    { value: studyCount, label: 'Study Mode' },
  ];

  return (
    <div className="mx-4 mt-4 mb-6 bg-surface border border-border rounded-3xl overflow-hidden shadow-[0_4px_12px_rgba(0,0,0,0.3)]">
      <div className="bg-primary/20 px-6 pt-6 pb-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center flex-1 min-w-0">
            <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center mr-4 flex-shrink-0">
              <span className="text-white text-2xl font-bold">G</span>
            </div>
            <div className="min-w-0">
              <p className="text-xl font-bold text-text-primary mb-1 truncate">Guest User</p>
              <p className="text-sm text-text-secondary">Not signed in</p>
            </div>
          </div>
          <Link to="/settings" aria-label="Settings" className="-m-2.5 p-2.5 text-text-secondary">
            <Icon name="settings-outline" size={24} />
          </Link>
        </div>
      </div>
      <div className="px-6 py-4 flex justify-around">
        {stats.map((stat, i) => (
          <div key={stat.label} className="contents">
            {i > 0 && <div className="w-px mx-2 bg-border" />}
            <Link to="/history" className="flex-1 flex flex-col items-center">
              <span className="text-2xl font-bold text-text-primary mb-1">{stat.value}</span>
              <span className="text-xs text-text-secondary text-center">{stat.label}</span>
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
};

export default UserProfileCard;
