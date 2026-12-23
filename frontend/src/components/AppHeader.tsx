// Top bar used on every inner screen of the mobile app: back arrow, title, optional small subtitle.
import type { FC } from 'react';
import { Link } from 'react-router-dom';

interface AppHeaderProps {
  title: string;
  subtitle?: string;
  backTo: string;
}

const AppHeader: FC<AppHeaderProps> = ({ title, subtitle, backTo }) => (
  <header className="flex items-center bg-surface border-b border-border px-5 py-4 flex-shrink-0">
    <Link to={backTo} aria-label="Back" className="mr-4 -m-2.5 p-2.5 text-2xl leading-none text-text-primary">
      ←
    </Link>
    <div className="flex-1 min-w-0">
      <h1 className="text-lg font-semibold text-text-primary truncate">{title}</h1>
      {subtitle && <p className="text-xs text-text-secondary">{subtitle}</p>}
    </div>
  </header>
);

export default AppHeader;
