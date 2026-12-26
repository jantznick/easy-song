import type { FC } from 'react';
import type { LyricLine } from '../types/song';
import Switch from './Switch';

interface TranslationSwitchProps {
  lines: LyricLine[]; // the whole song
  checked: boolean;
  onChange: (value: boolean) => void;
}

/** The "Show translations" switch, or "Spanish only" when the song has no translation to show. */
const TranslationSwitch: FC<TranslationSwitchProps> = ({ lines, checked, onChange }) =>
  lines.some(line => line.english) ? (
    <div className="flex items-center">
      <span className="text-sm text-text-secondary mr-2">Show translations</span>
      <Switch checked={checked} onChange={onChange} label="Show translations" />
    </div>
  ) : (
    <span className="text-sm text-text-secondary">Spanish only</span>
  );

export default TranslationSwitch;
