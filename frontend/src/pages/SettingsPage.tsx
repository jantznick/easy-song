import type { FC, ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import TabBar from '../components/TabBar';
import Switch from '../components/Switch';
import Icon from '../components/Icon';
import type { IconName } from '../components/Icon';
import { signOut } from '../utils/account';
import { usePrefs } from '../utils/prefs';

// Settings, laid out like the mobile app's SettingsScreen. Only the settings that work on the web are here
// (Playback and Display); they are saved on your account. Reached from the gear on the song list, or as
// the third tab inside a song (/songs/:videoId/settings).

const SettingsSection: FC<{ title: string; children: ReactNode }> = ({ title, children }) => (
  <div className="mb-6">
    <p className="text-xs font-semibold uppercase tracking-wide text-text-muted px-5 py-2">{title}</p>
    <div className="bg-surface border border-border rounded-xl overflow-hidden">{children}</div>
  </div>
);

const Row: FC<{ icon: IconName; title: string; subtitle?: string; children?: ReactNode; last?: boolean }> = ({ icon, title, subtitle, children, last }) => (
  <div className={`flex items-center py-3 px-5 ${last ? '' : 'border-b border-border'}`}>
    <div className="w-8 flex justify-center mr-3 text-primary flex-shrink-0">
      <Icon name={icon} size={22} />
    </div>
    <div className="flex-1 min-w-0">
      <p className="text-base font-medium text-text-primary">{title}</p>
      {subtitle && <p className="text-sm text-text-secondary mt-0.5">{subtitle}</p>}
    </div>
    {children}
  </div>
);

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: Array<[T, string]>; onChange: (v: T) => void }) {
  return (
    <div className="flex bg-surface border border-border rounded-full p-1 mt-2">
      {options.map(([key, label]) => (
        <button
          key={key}
          onClick={() => onChange(key)}
          className={`flex-1 py-2 rounded-full text-sm font-medium text-center transition-colors ${
            value === key ? 'bg-primary text-white' : 'text-text-secondary'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

const SettingsPage: FC = () => {
  const { videoId } = useParams<{ videoId?: string }>();
  const { user, preferences, setPlayback, setDisplay } = usePrefs();

  return (
    <div className="h-dvh flex flex-col bg-background">
      <AppHeader title="Settings" backTo="/" />

      <div className="flex-1 min-h-0 overflow-y-auto px-8 pt-6 pb-8">
        <div className="mb-6 bg-surface border border-border rounded-xl overflow-hidden">
          <div className="flex items-center p-5">
            <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center mr-4 text-primary flex-shrink-0">
              <Icon name="person" size={32} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-lg font-semibold text-text-primary mb-1 truncate">{user?.name ?? 'Guest User'}</p>
              <p className="text-sm text-text-secondary truncate">{user?.email ?? 'Not signed in'}</p>
            </div>
          </div>
        </div>

        <SettingsSection title="Playback">
          <Row icon="play-circle" title="Autoplay" subtitle="Automatically start playing videos">
            <Switch checked={preferences.playback.autoplay} onChange={v => setPlayback('autoplay', v)} label="Autoplay" />
          </Row>
          <Row icon="arrow-down-circle" title="Auto-scroll Lyrics" subtitle="Automatically scroll to active lyric line">
            <Switch checked={preferences.playback.autoscroll} onChange={v => setPlayback('autoscroll', v)} label="Auto-scroll Lyrics" />
          </Row>
          <Row icon="repeat" title="Loop Song" subtitle="Automatically replay when song ends" last>
            <Switch checked={preferences.playback.loop} onChange={v => setPlayback('loop', v)} label="Loop Song" />
          </Row>
        </SettingsSection>

        <SettingsSection title="Display">
          <div className="flex items-start py-3 px-5 border-b border-border">
            <div className="w-8 flex justify-center mr-3 text-primary flex-shrink-0 pt-0.5"><Icon name="text" size={22} /></div>
            <div className="flex-1">
              <p className="text-base font-medium text-text-primary">Font Size</p>
              <Segmented
                value={preferences.display.fontSize}
                options={[['small', 'S'], ['medium', 'M'], ['large', 'L']]}
                onChange={v => setDisplay('fontSize', v)}
              />
            </div>
          </div>
          <Row icon="language" title="Default Translation" subtitle="Show translations by default">
            <Switch checked={preferences.display.defaultTranslation} onChange={v => setDisplay('defaultTranslation', v)} label="Default Translation" />
          </Row>
          <div className="flex items-start py-3 px-5">
            <div className="w-8 flex justify-center mr-3 text-primary flex-shrink-0 pt-0.5"><Icon name="color-palette" size={22} /></div>
            <div className="flex-1">
              <p className="text-base font-medium text-text-primary">Theme</p>
              <Segmented
                value={preferences.display.theme}
                options={[['light', 'Light'], ['dark', 'Dark'], ['system', 'System']]}
                onChange={v => setDisplay('theme', v)}
              />
            </div>
          </div>
        </SettingsSection>

        {user && (
          <button
            onClick={() => void signOut()}
            className="w-full py-3 bg-surface border border-border rounded-xl text-base font-medium text-red-400"
          >
            Sign Out
          </button>
        )}
      </div>

      {videoId && <TabBar videoId={videoId} />}
    </div>
  );
};

export default SettingsPage;
