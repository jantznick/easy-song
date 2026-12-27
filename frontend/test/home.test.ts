import test from 'node:test';
import assert from 'node:assert/strict';
import { searchSongs } from '../src/utils/search.ts';
import { genreRows } from '../src/utils/home.ts';

const songs = [
  ['BAD BUNNY - CALLAÍTA', 'Bad Bunny'],
  ['DUELE EL CORAZON', 'Enrique Iglesias'],
  ['El Perdón (with Enrique Iglesias)', 'Nicky Jam'],
  ['Kat Dahlia - Gangsta en Español (Lyric Video)', 'Kat Dahlia'],
  ['Malu Trevejo - Luna Llena', 'Malu Trevejo'],
  ['Maluma - Corazón ft. Nego do Borel', 'Maluma'],
  ['Shakira - Perro Fiel ft. Nicky Jam', 'Shakira'],
  ['Taki Taki', 'DJ Snake'],
  ['Una Lady Como Tú - MTZ Manuel Turizo', 'Manuel Turizo'],
].map(([title, artist], i) => ({ videoId: String(i), title, artist, thumbnailUrl: '' }));
const titles = (query: string) => searchSongs(songs, query).map(song => song.title);

test('nothing typed: every song in its own order', () => {
  assert.deepEqual(searchSongs(songs, '  '), songs);
});

test('accents and case do not matter, either way round', () => {
  const both = ['DUELE EL CORAZON', 'Maluma - Corazón ft. Nego do Borel'];
  assert.deepEqual(titles('corazon'), both);
  assert.deepEqual(titles('CORAZÓN'), both);
  assert.deepEqual(titles('espanol'), ['Kat Dahlia - Gangsta en Español (Lyric Video)']);
});

test('finds by artist, by part of a word, and by words from both in any order', () => {
  assert.deepEqual(titles('dj snake'), ['Taki Taki']);
  assert.deepEqual(titles('shak'), ['Shakira - Perro Fiel ft. Nicky Jam']);
  assert.deepEqual(titles('corazon maluma'), ['Maluma - Corazón ft. Nego do Borel']);
  assert.equal(titles('nicky jam').length, 2);
});

test('forgives typos: wrong, missing, extra and swapped letters', () => {
  assert.deepEqual(titles('shakria'), ['Shakira - Perro Fiel ft. Nicky Jam']);
  assert.deepEqual(titles('corason').length, 2);
  assert.deepEqual(titles('enrque iglesais').length, 2);
  assert.deepEqual(titles('calaita'), ['BAD BUNNY - CALLAÍTA']);
  assert.deepEqual(titles('badbunny'), ['BAD BUNNY - CALLAÍTA']);
});

test('close matches stay out when something matches exactly', () => {
  assert.deepEqual(titles('luna'), ['Malu Trevejo - Luna Llena']); // not "Una Lady"
});

test('finds nothing when nothing is close', () => {
  assert.deepEqual(titles('metallica'), []);
  assert.deepEqual(titles('xq'), []);
  assert.deepEqual(titles('???'), []);
});

test('a genre row shows only when it is not most of the list again', () => {
  const section = (id: string, count: number) => ({ id, title: id, songs: songs.slice(0, count) });
  assert.deepEqual(genreRows([section('all', 9), section('genre-latin', 9)], 9), []);
  assert.deepEqual(genreRows([section('all', 9), section('genre-pop', 4), section('genre-rock', 2)], 9).map(s => s.id), ['genre-pop']);
});
