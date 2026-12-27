import { useRef } from 'react';
import type { FC } from 'react';
import Icon from './Icon';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
}

// Search box that stays at the top of the home page while the list scrolls under it.
const SearchBar: FC<SearchBarProps> = ({ value, onChange }) => {
  const input = useRef<HTMLInputElement>(null);
  return (
    <form
      role="search"
      onSubmit={e => { e.preventDefault(); input.current?.blur(); }} // "Search" on the phone keyboard puts it away
      className="sticky top-0 z-10 bg-background px-4 py-3"
    >
      <div className="relative">
        <Icon name="search" size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary pointer-events-none" />
        <input
          ref={input}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-label="Search songs"
          placeholder="Search songs or artists"
          value={value}
          onChange={e => onChange(e.target.value)}
          className="w-full h-12 pl-12 pr-12 rounded-full bg-surface border border-border text-base text-text-primary placeholder:text-text-secondary outline-none focus:border-primary"
        />
        {value && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => { onChange(''); input.current?.focus(); }}
            className="absolute right-0 top-0 h-12 w-12 flex items-center justify-center text-text-secondary"
          >
            <Icon name="close-circle" size={22} />
          </button>
        )}
      </div>
    </form>
  );
};

export default SearchBar;
