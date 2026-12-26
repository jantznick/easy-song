// Runs the built server against a scratch Postgres database: TEST_DATABASE_URL=... npm test
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { spawn, execFileSync } = require('node:child_process');
const path = require('node:path');
const { Client } = require('pg');
const { startFakeIssuer } = require('./fake-issuer');

const root = path.join(__dirname, '..');
const DATABASE_URL = process.env.TEST_DATABASE_URL;
if (!DATABASE_URL) throw new Error('Set TEST_DATABASE_URL to an empty scratch database; the tests wipe it');

const nick = { sub: 'sub-nick', email: 'nick@example.com', email_verified: true, name: 'Nick' };
const rachel = { sub: 'sub-rachel', email: 'rachel@example.com', email_verified: true, name: 'Rachel' };
const AT = '2026-12-20T18:00:00.000Z';
let db, issuer, main, plain;

function startServer(port, extraEnv) {
  const base = `http://127.0.0.1:${port}`;
  const child = spawn('node', ['dist/index.js'], {
    cwd: root,
    env: { PATH: process.env.PATH, DATABASE_URL, PORT: String(port), NODE_ENV: 'production', SESSION_SECRET: 'test', FRONTEND_URL: base, ...extraEnv(base) },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  return { base, child };
}

// Just enough of a browser: keeps cookies, follows redirects when asked.
class Browser {
  constructor(server) { this.base = server.base; this.cookies = new Map(); this.flags = new Map(); }
  async fetch(url, { json, method, follow } = {}) {
    const target = new URL(url, this.base);
    const headers = { 'X-Forwarded-Proto': 'https' };
    if (target.origin === this.base) headers.Cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
    if (json !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(target, { method: method || (json === undefined ? 'GET' : 'POST'), headers, body: json === undefined ? undefined : JSON.stringify(json), redirect: 'manual' });
    if (target.origin === this.base) for (const line of res.headers.getSetCookie()) {
      const [pair] = line.split(';');
      const i = pair.indexOf('=');
      this.flags.set(pair.slice(0, i), line);
      if (/Expires=Thu, 01 Jan 1970/.test(line)) this.cookies.delete(pair.slice(0, i)); else this.cookies.set(pair.slice(0, i), pair.slice(i + 1));
    }
    if (follow && res.status === 302) {
      const next = new URL(res.headers.get('location'), target);
      if (next.origin === this.base && !next.pathname.startsWith('/api/')) return next.pathname + next.search;
      return this.fetch(next.href, { follow });
    }
    return res;
  }
  signIn(person, returnTo = '/') { issuer.next = person; return this.fetch(`/api/auth/oidc/start?return=${encodeURIComponent(returnTo)}`, { follow: true }); }
  async json(url, opts) { const r = await this.fetch(url, opts); return { status: r.status, body: r.status === 204 ? null : await r.json() }; }
}

const count = async (table) => Number((await db.query(`SELECT count(*) FROM "${table}"`)).rows[0].count);

before(async () => {
  db = new Client({ connectionString: DATABASE_URL });
  await db.connect();
  await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], { cwd: root, env: { ...process.env, DATABASE_URL }, stdio: 'ignore' });
  for (const [id, title] of [['song1', 'Uno'], ['song2', 'Dos']]) {
    await db.query('INSERT INTO "Song"("id","videoId","title","artist","lyricsTextSpanish","songFilePath","updatedAt") VALUES ($1,$1,$2,\'A\',\'x\',\'x\',now())', [id, title]);
  }
  issuer = await startFakeIssuer();
  main = startServer(3911, (base) => ({
    LOCAL_AUTH_ENABLED: 'false', OIDC_ISSUER_URL: issuer.url, OIDC_CLIENT_ID: 'test', OIDC_CLIENT_SECRET: 'test-secret',
    OIDC_REDIRECT_URI: `${base}/api/auth/oidc/callback`, OIDC_ALLOW_INSECURE_HTTP: 'true',
  }));
  plain = startServer(3912, () => ({})); // no OIDC: how the phone app's backend runs
  for (const { base } of [main, plain]) {
    for (let i = 0; ; i++) {
      try { if ((await fetch(`${base}/api/health`)).ok) break; } catch { /* not up yet */ }
      if (i > 100) throw new Error('server did not start');
      await new Promise((r) => setTimeout(r, 100));
    }
  }
});
beforeEach(async () => { issuer.tamper = {}; await db.query('DELETE FROM "User"'); });
after(async () => { main?.child.kill(); plain?.child.kill(); issuer?.close(); await db?.end(); });

test('first sign-in makes one account, goes back to the page, and sets a safe cookie', async () => {
  const b = new Browser(main);
  assert.equal((await b.fetch('/api/auth/check')).status, 401);
  assert.deepEqual((await b.json('/api/auth/session')).body, { oidc: true, user: null });
  assert.equal(await b.signIn(nick, '/songs/song1'), '/songs/song1');
  assert.ok(issuer.lastAuthorize.nonce && issuer.lastAuthorize.state);
  assert.equal(issuer.lastAuthorize.code_challenge_method, 'S256');
  for (const flag of ['HttpOnly', 'Secure', 'SameSite=Lax']) assert.match(b.flags.get('easysong.sid'), new RegExp(flag));
  assert.equal((await b.json('/api/auth/session')).body.user.name, 'Nick');
  assert.equal((await b.fetch('/api/auth/check')).status, 204);
  assert.equal(await new Browser(main).signIn(nick), '/');
  assert.equal(await count('User'), 1);
});

test('people are matched on the subject, not the email', async () => {
  await new Browser(main).signIn(nick);
  const moved = new Browser(main);
  await moved.signIn({ ...nick, email: 'new@example.com' });
  assert.equal(await count('User'), 1);
  const other = new Browser(main);
  assert.equal(await other.signIn({ ...rachel, email: nick.email }), '/?signin=email_taken');
  assert.equal((await other.json('/api/auth/session')).body.user, null);
});

test('an unverified older account with the same email is not taken over; a verified one is', async () => {
  await db.query('INSERT INTO "User"("id","email","name","updatedAt") VALUES (\'old\',$1,\'Old\',now())', [nick.email]);
  assert.equal(await new Browser(main).signIn(nick), '/?signin=email_taken');
  await db.query('UPDATE "User" SET "emailVerified"=true');
  assert.equal(await new Browser(main).signIn({ ...nick, email_verified: false }), '/?signin=email_taken');
  const b = new Browser(main);
  assert.equal(await b.signIn(nick), '/');
  assert.equal((await b.json('/api/auth/session')).body.user.id, 'old');
});

test('wrong state, wrong nonce, wrong audience and missing cookie are refused', async () => {
  const b = new Browser(main);
  issuer.next = nick;
  const start = await b.fetch('/api/auth/oidc/start');
  const back = (await fetch(start.headers.get('location'), { redirect: 'manual' })).headers.get('location');
  const wrongState = back.replace(/state=[^&]+/, 'state=nope');
  assert.equal(await b.fetch(wrongState, { follow: true }), '/?signin=expired');
  assert.equal(await b.fetch(back, { follow: true }), '/?signin=expired'); // cookie was cleared
  assert.equal(await new Browser(main).fetch(back, { follow: true }), '/?signin=expired'); // someone else's link
  issuer.tamper = { nonce: 'wrong' };
  assert.equal(await b.signIn(nick), '/?signin=failed');
  issuer.tamper = {};
  issuer.audience = 'another-app';
  assert.equal(await b.signIn(nick), '/?signin=failed');
  issuer.audience = null;
  assert.equal(await count('User'), 0);
});

test('the return address stays on this site', async () => {
  for (const bad of ['//evil.example', 'https://evil.example', '/\\evil.example', '/a\\b', '/\t/evil.example']) {
    assert.equal(await new Browser(main).signIn(nick, bad), '/');
  }
  assert.equal(await new Browser(main).signIn(nick, '/make/'), '/make/');
});

test('import: browser data comes in once, never over newer account settings; two people stay apart', async () => {
  const n = new Browser(main);
  const r = new Browser(main);
  await n.signIn(nick);
  await r.signIn(rachel);
  const browserData = {
    preferences: { playback: { loop: true, autoplay: 'yes' }, display: { fontSize: 'large', theme: 'neon' } },
    history: [
      { videoId: 'song1', mode: 'Play Mode', at: AT }, { videoId: 'song1', mode: 'Play Mode', at: AT },
      { videoId: 'song2', mode: 'Study Mode', at: AT }, { videoId: 'gone', mode: 'Play Mode', at: AT },
      { videoId: 'song1', mode: 'Play Mode', at: 'rubbish' }, { videoId: 'song1', mode: 'Play Mode', at: '2999-01-01T00:00:00Z' }, null,
    ],
  };
  assert.equal((await n.json('/api/user/preferences')).body.playback.loop, false); // reading first doesn't block the import
  const [a, b] = await Promise.all([n.json('/api/user/import', { json: browserData }), n.json('/api/user/import', { json: browserData })]);
  assert.equal(a.body.historyImported + b.body.historyImported, 2);
  assert.equal(Number(a.body.preferencesImported) + Number(b.body.preferencesImported), 1);
  const prefs = (await n.json('/api/user/preferences')).body;
  assert.deepEqual(prefs.playback, { autoplay: false, autoscroll: true, loop: true });
  assert.deepEqual(prefs.display, { fontSize: 'large', defaultTranslation: false, theme: 'dark' });

  await n.json('/api/user/preferences', { method: 'PUT', json: { display: { fontSize: 'small' } } });
  await n.json('/api/user/import', { json: browserData });
  assert.equal((await n.json('/api/user/preferences')).body.display.fontSize, 'small');
  const history = (await n.json('/api/history?pageSize=200')).body;
  assert.deepEqual([history.totalCount, history.playModeCount, history.studyModeCount], [2, 1, 1]);
  assert.equal(history.items[0].playedAt, AT);

  assert.equal((await r.json('/api/history')).body.totalCount, 0);
  assert.equal((await r.json('/api/user/preferences')).body.display.fontSize, 'medium');
});

test('history is complete for household accounts, and saved plays show up', async () => {
  const b = new Browser(main);
  await b.signIn(nick);
  const history = Array.from({ length: 30 }, (_, i) => ({ videoId: 'song1', mode: 'Play Mode', at: new Date(Date.parse(AT) + i * 1000).toISOString() }));
  await b.json('/api/user/import', { json: { history } });
  const played = await b.json('/api/history', { json: { videoId: 'song2', mode: 'Study Mode' } });
  assert.equal(played.status, 201);
  const got = (await b.json('/api/history?pageSize=200')).body;
  assert.equal(got.items.length, 31);
  assert.equal(got.items[0].id, played.body.id);
});

test('signing out ends the session; a deleted account is signed out', async () => {
  const b = new Browser(main);
  await b.signIn(nick);
  const old = new Map(b.cookies);
  await b.fetch('/api/auth/logout', { method: 'POST' });
  b.cookies = old;
  assert.equal((await b.fetch('/api/auth/check')).status, 401);
  await b.signIn(nick);
  await db.query('DELETE FROM "User"');
  assert.equal((await b.fetch('/api/auth/check')).status, 401);
});

test('password sign-in is off when told so', async () => {
  const b = new Browser(main);
  for (const p of ['register', 'login', 'request-login-code', 'verify-login-code']) {
    assert.equal((await b.fetch(`/api/auth/${p}`, { json: { email: 'x@example.com', password: 'Abcdef12!', name: 'X' } })).status, 404);
  }
});

test('without OIDC the phone app still registers, signs in and keeps its data', async () => {
  const b = new Browser(plain);
  assert.equal((await b.json('/api/auth/session')).body.oidc, false);
  assert.equal((await b.fetch('/api/auth/oidc/start')).status, 404);
  const creds = { email: 'app@example.com', password: 'Abcdef12!', name: 'App' };
  assert.equal((await b.fetch('/api/auth/register', { json: creds })).status, 201);
  const again = new Browser(plain);
  assert.equal((await again.fetch('/api/auth/login', { json: creds })).status, 200);
  assert.equal((await again.json('/api/auth/me')).body.email, creds.email);
  const prefs = (await again.json('/api/user/preferences')).body;
  assert.deepEqual(prefs.language, { learning: 'Spanish', interface: 'English' });
  const put = await again.json('/api/user/preferences', { method: 'PUT', json: { language: { learning: 'French' } } });
  assert.equal(put.body.language.learning, 'French');
  const entry = (await again.json('/api/history', { json: { song: 'Uno', artist: 'A', videoId: 'song1', mode: 'Play Mode' } })).body;
  for (const key of ['id', 'song', 'artist', 'mode', 'videoId', 'date', 'time']) assert.ok(entry[key], key);
  assert.equal((await again.json('/api/songs')).body.length, 2);
});

test('the song list says which songs only have Spanish', async () => {
  await db.query('UPDATE "Song" SET "lyricsTextEnglish"=\'y\' WHERE "videoId"=\'song1\'');
  const { body } = await new Browser(main).json('/api/songs');
  assert.deepEqual(body.map((s) => [s.videoId, s.hasEnglish]).sort(), [['song1', true], ['song2', false]]);
});
