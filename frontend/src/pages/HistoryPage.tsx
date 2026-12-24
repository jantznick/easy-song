import type { FC } from 'react';
import { Link } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import Icon from '../components/Icon';
import { usePrefs } from '../utils/prefs';

// Song history, like the mobile app's SongHistoryScreen (opened from the counts on the profile card).
const HistoryPage: FC = () => {
  const { history: { items: history } } = usePrefs();

  return (
    <div className="h-dvh flex flex-col bg-background">
      <AppHeader title="Song History" backTo="/" />
      <div className="flex-1 min-h-0 overflow-y-auto px-5 pt-6 pb-5">
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          {history.length === 0 ? (
            <div className="py-12 px-5 text-center">
              <p className="text-base text-text-muted">No song history yet</p>
              <p className="text-sm text-text-muted mt-2">Start playing songs to see your history here</p>
            </div>
          ) : (
            history.map((item, index) => {
              const when = new Date(item.at);
              return (
                <Link
                  key={item.id ?? `${item.videoId}-${item.at}`}
                  to={item.mode === 'Play Mode' ? `/songs/${item.videoId}` : `/songs/${item.videoId}/study`}
                  className={`flex items-center py-4 px-5 ${index < history.length - 1 ? 'border-b border-border' : ''}`}
                >
                  <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center mr-3 text-primary flex-shrink-0">
                    <Icon name={item.mode === 'Play Mode' ? 'play-circle' : 'school'} size={20} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-base font-medium text-text-primary mb-1 truncate">{item.song}</p>
                    <p className="text-sm text-text-secondary mb-1 truncate">{item.artist}</p>
                    <div className="flex items-center">
                      <span className="bg-primary/10 px-2 py-0.5 rounded mr-2 text-xs font-medium text-primary">{item.mode}</span>
                      <span className="text-xs text-text-muted">
                        {when.toLocaleDateString()} • {when.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                  <Icon name="chevron-forward" size={20} className="text-text-secondary flex-shrink-0" />
                </Link>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default HistoryPage;
