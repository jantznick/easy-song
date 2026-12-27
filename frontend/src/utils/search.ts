// Song search for the home page: runs in the browser, ignores accents and case, forgives small typos.
// Exact matches win; close matches are only shown when nothing matches exactly.

interface Searchable { title: string; artist: string }

/** "Corazón" -> "corazon", "Un Millón (Remix)" -> "un millon remix" */
export const normalize = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// How many typos a word may have: none in short words, where nearly everything looks alike.
const typosAllowed = (word: string): number => (word.length < 4 ? 0 : word.length < 8 ? 1 : 2);

/** Fewest typos (letter missing, extra, wrong, or two swapped) between `typed` and the start of `word`, up to `max`. */
function typosAtStart(typed: string, word: string, max: number): number {
  let before: number[] = [];
  let previous = Array.from({ length: word.length + 1 }, (_, j) => j);
  for (let i = 1; i <= typed.length; i++) {
    const row = [i];
    for (let j = 1; j <= word.length; j++) {
      const same = typed[i - 1] === word[j - 1];
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (same ? 0 : 1));
      if (i > 1 && j > 1 && typed[i - 1] === word[j - 2] && typed[i - 2] === word[j - 1]) {
        row[j] = Math.min(row[j], before[j - 2] + 1);
      }
    }
    if (Math.min(...row) > max) return Infinity;
    before = previous;
    previous = row;
  }
  return Math.min(...previous);
}

/** Lower is better; Infinity is no match. */
function scoreExact(typed: string, words: string[]): number {
  if (words.includes(typed)) return 0;
  if (words.some(word => word.startsWith(typed))) return 1;
  return typed.length >= 3 && words.some(word => word.includes(typed)) ? 2 : Infinity;
}

function scoreClose(typed: string, words: string[]): number {
  const exact = scoreExact(typed, words);
  if (exact < Infinity) return exact;
  const max = typosAllowed(typed);
  if (max === 0) return Infinity;
  const typos = Math.min(...words.map(word => typosAtStart(typed, word, max)));
  return typos <= max ? 2 + typos : Infinity;
}

/** The songs that match every word typed, best first; all of them, in their own order, when nothing is typed. */
export function searchSongs<T extends Searchable>(songs: T[], query: string): T[] {
  const typed = normalize(query).split(' ').filter(Boolean);
  if (typed.length === 0) return query.trim() ? [] : songs;
  const joined = typed.join('');

  const entries = songs.map(song => {
    const words = normalize(`${song.title} ${song.artist}`).split(' ');
    return { song, words, joined: words.join('') };
  });

  const rank = (score: (word: string, words: string[]) => number) =>
    entries
      .map(entry => ({ song: entry.song, score: typed.reduce((sum, word) => sum + score(word, entry.words), 0) }))
      .filter(match => match.score < Infinity)
      .sort((a, b) => a.score - b.score)
      .map(match => match.song);

  const exact = rank(scoreExact);
  if (exact.length > 0) return exact;
  // "badbunny", "takitaki": words typed without the space
  const runTogether = joined.length >= 4 ? entries.filter(entry => entry.joined.includes(joined)) : [];
  if (runTogether.length > 0) return runTogether.map(entry => entry.song);
  return rank(scoreClose);
}
