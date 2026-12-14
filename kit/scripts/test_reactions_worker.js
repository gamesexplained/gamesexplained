#!/usr/bin/env node
// The Worker behind readers' reactions (site/reactions/worker.mjs), run in Node against a stand-in
// for Cloudflare's Durable Object storage: a press from the site's own pages adds one reader to a
// count, and a reader who presses again the same day adds nothing; the site's pages learn which
// counts the reader is on, and other sites do not; a press from elsewhere, or one that is not
// {page, key}, counts nothing; a new day lets a reader count again and drops the old day's readers;
// nothing stored holds the reader's address; and a page cannot be filled with made-up keys.
'use strict';
const assert = require('assert');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..', '..');
const SITE = 'https://gamesexplained.com';
const PAGE = '/c64/wizball/discoveries.html';

// The storage calls worker.mjs makes, on a Map; delete() refuses more than 128 keys, as Cloudflare's does
class Storage {
  constructor() { this.m = new Map(); }
  async get(k) { return this.m.get(k); }
  async put(k, v) {
    if (typeof k === 'object') { for (const [a, b] of Object.entries(k)) this.m.set(a, b); }
    else this.m.set(k, v);
  }
  async delete(k) {
    const ks = Array.isArray(k) ? k : [k];
    assert.ok(ks.length <= 128, 'storage.delete takes at most 128 keys');
    let n = 0;
    for (const x of ks) n += this.m.delete(x) ? 1 : 0;
    return Array.isArray(k) ? n : n > 0;
  }
  async list({ prefix = '' } = {}) {
    return new Map([...this.m].filter(([k]) => k.startsWith(prefix)).sort(([a], [b]) => (a < b ? -1 : 1)));
  }
}

(async () => {
  const W = await import(pathToFileURL(path.join(ROOT, 'site', 'reactions', 'worker.mjs')).href);
  const { MAX_KEYS } = W.Page.LIMITS;
  // the runtime refuses a Worker module that exports anything but handlers and classes
  for (const [name, v] of Object.entries(W)) {
    assert.ok(typeof v === 'function' || (name === 'default' && typeof v.fetch === 'function'), `worker.mjs exports ${name}, which Cloudflare refuses`);
  }
  const objects = new Map();
  let clock = new Date('2026-12-01T10:00:00Z');
  const env = {
    ORIGINS: SITE + ',https://www.gamesexplained.com',
    PAGES: {
      idFromName: name => name,
      get: id => {
        if (!objects.has(id)) {
          const o = new W.Page({ storage: new Storage() });
          o.now = () => clock;
          objects.set(id, o);
        }
        const o = objects.get(id);
        return { fetch: (u, init) => o.fetch(new Request(u, init)) };
      },
    },
  };
  const api = 'https://reactions.example.workers.dev';
  const A = '203.0.113.7', B = '198.51.100.9';
  async function counts(page = PAGE, { origin = '', ip = A } = {}) {
    const headers = { 'CF-Connecting-IP': ip };
    if (origin) headers.Origin = origin;
    const r = await W.default.fetch(new Request(`${api}/counts?page=${encodeURIComponent(page)}`, { headers }), env);
    return { status: r.status, cors: r.headers.get('Access-Control-Allow-Origin'), body: await r.json() };
  }
  async function press(body, { origin = SITE, ip = A } = {}) {
    const headers = { 'Content-Type': 'text/plain;charset=UTF-8', 'CF-Connecting-IP': ip };
    if (origin) headers.Origin = origin;
    const r = await W.default.fetch(new Request(`${api}/react`, { method: 'POST', headers,
      body: typeof body === 'string' ? body : JSON.stringify(body) }), env);
    return { status: r.status, cors: r.headers.get('Access-Control-Allow-Origin'), body: await r.json() };
  }

  // a page nobody has pressed on has no counts, and anyone may read them
  let c = await counts();
  assert.strictEqual(c.status, 200);
  assert.deepStrictEqual(c.body, { counts: {} });
  assert.strictEqual(c.cors, '*');
  assert.deepStrictEqual((await counts(PAGE, { origin: SITE })).body, { counts: {}, mine: [] });
  assert.strictEqual((await counts('/c64/wizball/../index.html')).status, 400, 'only a game\'s tabs have counts');
  assert.strictEqual((await counts('/c64/wizball/index.html')).status, 200, 'How it works has counts too');

  // a press from the site adds one reader, and the page's counts show it
  let p = await press({ page: PAGE, key: 'clock:new' });
  assert.strictEqual(p.status, 200);
  assert.deepStrictEqual(p.body, { count: 1, mine: true });
  assert.strictEqual(p.cors, SITE);

  // the same reader pressing again that day adds nothing, from either address of the site
  // and whatever else the press says
  for (const [body, opts] of [
    [{ page: PAGE, key: 'clock:new' }, {}],
    [{ page: PAGE, key: 'clock:new' }, { origin: 'https://www.gamesexplained.com' }],
    [{ page: PAGE, key: 'clock:new', n: 100 }, {}],
  ]) {
    assert.deepStrictEqual((await press(body, opts)).body, { count: 1, mine: true }, 'one reader is one');
  }
  // another reader adds one, and each reaction and section counts a reader on its own
  assert.deepStrictEqual((await press({ page: PAGE, key: 'clock:new' }, { ip: B })).body, { count: 2, mine: true });
  assert.deepStrictEqual((await press({ page: PAGE, key: 'clock:wow' })).body, { count: 1, mine: true });
  assert.deepStrictEqual((await press({ page: PAGE, key: 'remember:new' })).body, { count: 1, mine: true });
  assert.deepStrictEqual((await counts()).body.counts, { 'clock:new': 2, 'clock:wow': 1, 'remember:new': 1 });
  // the same reader on another game is a reader there too
  assert.deepStrictEqual((await press({ page: '/c64/paradroid/discoveries.html', key: 'x:new' })).body, { count: 1, mine: true });

  // the site's pages learn which counts this reader is on; another site, or no Origin, does not
  assert.deepStrictEqual((await counts(PAGE, { origin: SITE })).body.mine.sort(), ['clock:new', 'clock:wow', 'remember:new']);
  assert.deepStrictEqual((await counts(PAGE, { origin: SITE, ip: B })).body.mine, ['clock:new']);
  assert.ok(!('mine' in (await counts(PAGE, { origin: 'https://example.com' })).body), 'another site learns nothing of the reader');
  assert.ok(!('mine' in (await counts()).body), 'a request with no Origin learns nothing of the reader');

  // presses from elsewhere, or that are not a press, count nothing
  for (const [why, body, opts, status] of [
    ['another site', { page: PAGE, key: 'clock:new' }, { origin: 'https://example.com', ip: '192.0.2.1' }, 403],
    ['no Origin', { page: PAGE, key: 'clock:new' }, { origin: '', ip: '192.0.2.1' }, 403],
    ['not a game\'s tab', { page: '/c64/wizball/', key: 'clock:new' }, { ip: '192.0.2.1' }, 400],
    ['a page in a deeper folder', { page: '/c64/wizball/reference/a.html', key: 'clock:new' }, { ip: '192.0.2.1' }, 400],
    ['no key', { page: PAGE }, { ip: '192.0.2.1' }, 400],
    ['a key with no reaction', { page: PAGE, key: 'clock' }, { ip: '192.0.2.1' }, 400],
    ['a key with a space', { page: PAGE, key: 'clo ck:new' }, { ip: '192.0.2.1' }, 400],
    ['not JSON', 'clock:new', { ip: '192.0.2.1' }, 400],
  ]) {
    assert.strictEqual((await press(body, opts)).status, status, why);
  }
  assert.deepStrictEqual((await counts()).body.counts, { 'clock:new': 2, 'clock:wow': 1, 'remember:new': 1 }, 'nothing refused was counted');

  // nothing stored names the reader
  const stored = JSON.stringify([...objects.values()].flatMap(o => [...o.storage.m]));
  assert.ok(!stored.includes(A) && !stored.includes(B), 'no address is stored');

  // a new day: the reader counts again, and only today's readers are kept
  const page = objects.get(PAGE);
  const readers = () => [...page.storage.m.keys()].filter(k => k.startsWith('u:'));
  assert.strictEqual(readers().length, 4);
  for (let i = 0; i < 300; i++) page.storage.m.set('u:old' + i + ':x:new', 1);   // more than one delete() call's worth
  clock = new Date('2026-12-02T00:00:01Z');
  assert.deepStrictEqual((await counts(PAGE, { origin: SITE })).body.mine, [], "yesterday's presses are not today's");
  assert.deepStrictEqual((await press({ page: PAGE, key: 'clock:new' })).body, { count: 3, mine: true });
  assert.deepStrictEqual((await press({ page: PAGE, key: 'clock:new' })).body, { count: 3, mine: true });
  assert.strictEqual(readers().length, 1, "only today's readers are kept");

  // a page holds at most MAX_KEYS counts, so made-up keys cannot fill it
  const other = '/c64/uridium/discoveries.html';
  for (let i = 0; i < MAX_KEYS; i++) {
    assert.deepStrictEqual((await press({ page: other, key: `s${i}:new` })).body, { count: 1, mine: true });
  }
  assert.deepStrictEqual((await press({ page: other, key: 'one-more:new' })).body, { count: 0, mine: false });
  assert.deepStrictEqual((await press({ page: other, key: 's0:new' }, { ip: B })).body, { count: 2, mine: true }, 'a count it has still grows');

  // the preflight a browser may send, and an address the Worker does not serve
  const pre = await W.default.fetch(new Request(`${api}/react`, { method: 'OPTIONS', headers: { Origin: SITE } }), env);
  assert.strictEqual(pre.status, 204);
  assert.strictEqual(pre.headers.get('Access-Control-Allow-Origin'), SITE);
  assert.strictEqual((await W.default.fetch(new Request(`${api}/`), env)).status, 404);

  console.log('OK - reactions Worker: counts each reader once a day, refuses presses from elsewhere, keeps no address');
})().catch(e => { console.error('FAIL:', e && e.stack || e); process.exit(1); });
