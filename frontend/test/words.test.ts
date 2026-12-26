// Run with `npm test` (Node 24). Lines are made up, in the style of the songs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { blankOut, buildQuiz, buildWordList } from '../src/utils/words.ts';
import { GLOSSARY } from '../src/data/glossary.ts';

const line = (spanish: string, english: string | null) => ({ spanish, english, explanation: null, start_ms: 0, end_ms: 1 });
const lines = [
  line('Quiero bailar contigo esta noche', 'I want to dance with you tonight'),
  line('Bailando en la playa con la luna', 'Dancing on the beach with the moon'),
  line('Mi corazón nunca olvida', 'My heart never forgets'),
  line('El vino está en la mesa', 'The wine is on the table'),
];
const find = (word: string, from = lines) => buildWordList(from).find(w => w.word === word);

test('lists a word once, in its dictionary form, with the line and how often it is sung', () => {
  const dance = find('bailar');
  assert.equal(dance?.meaning, 'to dance');
  assert.equal(dance?.count, 2);
  assert.ok(dance && dance.spanish.toLowerCase().includes(dance.form));
  assert.equal(find('querer')?.form, 'quiero');
});

test('the translation decides between two words with the same form', () => {
  assert.equal(find('el vino')?.meaning, 'wine');
  assert.equal(find('venir'), undefined);
  const came = [line('Ella vino a mi casa', 'She came to my house')];
  assert.equal(find('venir', came)?.form, 'vino');
  assert.equal(find('el vino', came), undefined);
});

test('leaves out a word the translation does not back up, and lines without one', () => {
  assert.deepEqual(buildWordList([line('Mi corazón', 'My darling'), line('La luna', null)]), []);
});

test('a missing word is blanked as a whole word only', () => {
  assert.equal(blankOut('Sola, solamente sola', 'sola'), '____, solamente ____');
});

test('every question has four different answers, one of them right', () => {
  const words = buildWordList(lines);
  for (let seed = 1; seed < 200; seed++) {
    let n = seed;
    const random = () => (n = (n * 16807) % 2147483647) / 2147483647;
    const quiz = buildQuiz(words, random);
    assert.ok(quiz.length > 0 && quiz.length <= 10);
    for (const q of quiz) {
      assert.equal(new Set(q.options).size, 4);
      assert.ok(q.options.includes(q.answer));
      if (q.kind === 'missing') assert.ok(q.prompt.includes('____'));
    }
  }
});

test('no quiz when there are too few words', () => {
  assert.deepEqual(buildQuiz(buildWordList(lines.slice(2, 3))), []);
});

test('every glossary row has a word and a meaning, and no row is there twice', () => {
  const rows = GLOSSARY.split('\n').filter(r => r.trim());
  const words = rows.map(r => r.split('|')[0].trim());
  for (const r of rows) assert.ok(/^[^|]+\|[^|]*[a-z][^|]*(\|[^|]*){0,2}$/i.test(r), r);
  assert.deepEqual(words.filter((w, i) => words.indexOf(w) !== i), []);
});
