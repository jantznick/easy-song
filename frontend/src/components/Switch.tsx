// iOS-style switch, colors from the mobile app's <Switch> (track #6366F1 when on).
import type { FC } from 'react';

interface SwitchProps {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}

const Switch: FC<SwitchProps> = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-[31px] w-[51px] flex-shrink-0 rounded-full transition-colors duration-200 ${
      checked ? 'bg-primary' : 'bg-border'
    }`}
  >
    <span
      className={`absolute top-[2px] left-[2px] h-[27px] w-[27px] rounded-full shadow transition-transform duration-200 ${
        checked ? 'translate-x-5 bg-white' : 'translate-x-0 bg-text-secondary'
      }`}
    />
  </button>
);

export default Switch;
