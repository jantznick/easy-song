// Word list and quiz for one song, made in the browser from the lyrics and translations the app already has.
// A word is only listed when the saved translation of a line it is sung in backs up its meaning.
import type { LyricLine } from '../types/song.ts';
import { GLOSSARY } from '../data/glossary.ts';

export interface SongWord {
  word: string; // dictionary form: "querer", "el corazón"
  meaning: string; // "to want, to love"
  form: string; // as sung in the example line: "quiero"
  spanish: string; // the example line
  english: string;
  count: number; // how often it is sung in this song
}

export interface QuizQuestion {
  kind: 'meaning' | 'missing';
  word: SongWord;
  prompt: string; // the word, or the line with a blank
  hint: string; // the line it is in, or that line in English
  options: string[];
  answer: string;
}

interface Entry { word: string; meaning: string; phrases: string[][]; extra: string[] }

const SPANISH_WORD = /[a-záéíóúüñ]+/gi;
const SMALL_WORDS = new Set(['to', 'the', 'a', 'an', 'of', 'for', 'in', 'up', 'on', 'down', 'someone', 'something', 'as']);
const ENDINGS = ['', 's', 'es', 'd', 'ed', 'ing', 'in', 'er', 'ly'];

const englishTokens = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/can't/g, 'can not').replace(/won't/g, 'will not').replace(/n't\b/g, ' not')
    .replace(/'m\b/g, ' am').replace(/'re\b/g, ' are').replace(/'ll\b/g, ' will').replace(/'ve\b/g, ' have')
    .replace(/'s\b/g, ' is')
    .replace(/\bgonna\b/g, 'going to').replace(/\bwanna\b/g, 'want to').replace(/\bgotta\b/g, 'got to')
    .match(/[a-z]+/g) ?? [];

/** "dance" also finds dances, danced and dancing; "stop" finds stopped; "try" finds tries. */
const sameWord = (token: string, term: string): boolean => {
  if (token === term) return true;
  if (term.length < 3 || token[0] !== term[0]) return false;
  const stems = [term, term + term.slice(-1)];
  if (term.endsWith('e')) stems.push(term.slice(0, -1));
  if (term.endsWith('y')) stems.push(term.slice(0, -1) + 'i');
  return stems.some((stem, i) => token.startsWith(stem) && ENDINGS.indexOf(token.slice(stem.length)) >= (i === 0 ? 0 : 1));
};

const has = (tokens: string[], term: string) => tokens.some(token => sameWord(token, term));

/** Every form in the glossary, with the words it can belong to. */
const FORMS: Map<string, Entry[]> = (() => {
  const forms = new Map<string, Entry[]>();
  for (const row of GLOSSARY.split('\n')) {
    if (!row.trim()) continue;
    const [word, meaning, others = '', extra = ''] = row.split('|').map(part => part.trim());
    const phrases = meaning
      .replace(/\([^)]*\)/g, '')
      .split(',')
      .map(phrase => {
        const all = phrase.toLowerCase().match(/[a-z]+/g) ?? [];
        const main = all.filter(w => !SMALL_WORDS.has(w));
        return main.length ? main : all;
      })
      .filter(phrase => phrase.length > 0);
    const entry: Entry = { word, meaning, phrases, extra: extra.split(' ').filter(Boolean) };
    const own = word.toLowerCase().replace(/^(el|la|los|las) /, '');
    for (const form of new Set([own, ...others.split(' ').filter(Boolean)])) {
      if (form.includes(' ')) continue;
      forms.set(form, [...(forms.get(form) ?? []), entry]);
    }
  }
  return forms;
})();

/** 2: the translation has the meaning itself, 1: it has another way to say it, 0: not backed up. */
const support = (entry: Entry, tokens: string[]): 0 | 1 | 2 => {
  if (entry.phrases.some(phrase => phrase.every(term => has(tokens, term)))) return 2;
  return entry.extra.some(term => has(tokens, term)) ? 1 : 0;
};

export function buildWordList(lines: LyricLine[]): SongWord[] {
  const found = new Map<string, { item: SongWord; score: number }>();
  for (const line of lines) {
    if (!line.english) continue;
    const words = line.spanish.match(SPANISH_WORD) ?? [];
    const tokens = englishTokens(line.english);
    for (const form of words) {
      let best: Entry | null = null;
      let bestSupport = 0;
      for (const entry of FORMS.get(form.toLowerCase()) ?? []) {
        const s = support(entry, tokens);
        if (s > bestSupport) { best = entry; bestSupport = s; }
      }
      if (!best) continue;
      // The best example says the meaning itself and is a short line, but more than the word alone.
      const score = bestSupport * 100 - Math.abs(words.length - 6);
      const item: SongWord = {
        word: best.word, meaning: best.meaning, form: form.toLowerCase(), spanish: line.spanish, english: line.english, count: 1,
      };
      const known = found.get(best.word);
      if (!known) found.set(best.word, { item, score });
      else {
        const count = known.item.count + 1;
        if (score > known.score) { known.item = item; known.score = score; }
        known.item.count = count;
      }
    }
  }
  return [...found.values()].map(f => f.item);
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const meaningParts = (meaning: string) => meaning.toLowerCase().replace(/\([^)]*\)/g, '').split(',').map(p => p.trim());

/** Two words that could both be the right answer never appear in the same question. */
const tooClose = (a: SongWord, b: SongWord) => {
  const parts = meaningParts(a.meaning);
  return a.form === b.form || meaningParts(b.meaning).some(part => parts.includes(part));
};

/** The line with every place the word is sung replaced by a blank. */
export const blankOut = (line: string, form: string): string =>
  line.replace(SPANISH_WORD, w => (w.toLowerCase() === form ? '____' : w));

export const QUIZ_LENGTH = 10;
export const MIN_QUIZ_WORDS = 4;

export function buildQuiz(words: SongWord[], random: () => number = Math.random): QuizQuestion[] {
  const questions: QuizQuestion[] = [];
  for (const word of shuffle(words, random)) {
    if (questions.length === QUIZ_LENGTH) break;
    const others: SongWord[] = [];
    for (const other of shuffle(words, random)) {
      if (others.length === 3) break;
      if (![word, ...others].some(w => tooClose(w, other))) others.push(other);
    }
    if (others.length < 3) continue;
    const lineLength = (word.spanish.match(SPANISH_WORD) ?? []).length;
    const missing = questions.length % 2 === 1 && lineLength >= 3;
    const option = (w: SongWord) => (missing ? w.form : w.meaning);
    questions.push({
      kind: missing ? 'missing' : 'meaning',
      word,
      prompt: missing ? blankOut(word.spanish, word.form) : word.word,
      hint: missing ? word.english : word.spanish,
      options: shuffle([word, ...others].map(option), random),
      answer: option(word),
    });
  }
  return questions;
}
