/**
 * The OpenAI model that analyzes and translates songs (analyze-song.ts, translate-song.ts).
 * SONG_MODEL and SONG_REASONING change it for one run, for example SONG_MODEL=gpt-4o-2024-08-06.
 */
export const SONG_MODEL = process.env.SONG_MODEL || 'gpt-6.1-terra';
const REASONING = process.env.SONG_REASONING || 'none';

// USD per 1M tokens, only used for the cost lines in the log
const PRICES: Record<string, { input: number; output: number }> = {
  'gpt-6.1-terra': { input: 1, output: 5 },
  'gpt-4o-2024-08-06': { input: 2.5, output: 10 },
};
export const SONG_PRICE = PRICES[SONG_MODEL] ?? { input: 2.5, output: 10 };

/** Newer models take a reasoning setting, and a temperature only when reasoning is off; gpt-4o takes just a temperature. */
export const songModelParams: any = SONG_MODEL.startsWith('gpt-4')
  ? { model: SONG_MODEL, temperature: 0.7 }
  : { model: SONG_MODEL, reasoning_effort: REASONING, ...(REASONING === 'none' ? { temperature: 0.7 } : {}) };
