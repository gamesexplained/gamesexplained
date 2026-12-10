#!/usr/bin/env node
// The Worker behind readers' reactions (site/reactions/worker.mjs), run in Node against a stand-in
// for Cloudflare's Durable Object storage: a press from the site's own pages is counted and shown in
// the page's counts; a press from elsewhere, or one that is not {page, key, n} with n from 1 to the
// press limit, counts nothing; one reader's presses stop at the daily cap while another's still
// count; a new day starts the cap again and drops the old tallies; nothing stored holds the
// reader's address; and a page cannot be filled with made-up keys.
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
  const { MAX_PRESS, DAILY, MAX_KEYS } = W.Page.LIMITS;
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
  async function counts(page = PAGE) {
    const r = await W.default.fetch(new Request(`${api}/counts?page=${encodeURIComponent(page)}`), env);
    return { status: r.status, cors: r.headers.get('Access-Control-Allow-Origin'), body: await r.json() };
  }
  async function press(body, { origin = SITE, ip = '203.0.113.7' } = {}) {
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
  assert.strictEqual((await counts('/c64/wizball/../index.html')).status, 400, 'only a game\'s tabs have counts');
  assert.strictEqual((await counts('/c64/wizball/index.html')).status, 200, 'How it works has counts too');

  // a press from the site counts, and the page's counts show it
  let p = await press({ page: PAGE, key: 'clock:new', n: 5 });
  assert.strictEqual(p.status, 200);
  assert.deepStrictEqual(p.body, { count: 5, added: 5 });
  assert.strictEqual(p.cors, SITE);
  await press({ page: PAGE, key: 'clock:new', n: 1 }, { origin: 'https://www.gamesexplained.com' });
  assert.deepStrictEqual((await counts()).body.counts, { 'clock:new': 6 });

  // presses from elsewhere, or that are not a press, count nothing
  for (const [why, body, opts, status] of [
    ['another site', { page: PAGE, key: 'clock:new', n: 1 }, { origin: 'https://example.com' }, 403],
    ['no Origin', { page: PAGE, key: 'clock:new', n: 1 }, { origin: '' }, 403],
    ['n of 0', { page: PAGE, key: 'clock:new', n: 0 }, {}, 400],
    ['n past a press', { page: PAGE, key: 'clock:new', n: MAX_PRESS + 1 }, {}, 400],
    ['n not whole', { page: PAGE, key: 'clock:new', n: 1.5 }, {}, 400],
    ['n as text', { page: PAGE, key: 'clock:new', n: '5' }, {}, 400],
    ['not a game\'s tab', { page: '/c64/wizball/', key: 'clock:new', n: 1 }, {}, 400],
    ['a page in a deeper folder', { page: '/c64/wizball/reference/a.html', key: 'clock:new', n: 1 }, {}, 400],
    ['a key with no reaction', { page: PAGE, key: 'clock', n: 1 }, {}, 400],
    ['a key with a space', { page: PAGE, key: 'clo ck:new', n: 1 }, {}, 400],
    ['not JSON', 'clock:new', {}, 400],
  ]) {
    assert.strictEqual((await press(body, opts)).status, status, why);
  }
  assert.deepStrictEqual((await counts()).body.counts, { 'clock:new': 6 }, 'nothing refused was counted');

  // one reader stops at the daily cap; another still counts
  let added = 6;
  while (added < DAILY) {
    const n = Math.min(MAX_PRESS, DAILY - added);
    assert.strictEqual((await press({ page: PAGE, key: 'clock:remember', n })).body.added, n);
    added += n;
  }
  p = await press({ page: PAGE, key: 'clock:remember', n: 10 });
  assert.deepStrictEqual(p.body, { count: DAILY - 6, added: 0 }, 'the cap holds');
  p = await press({ page: PAGE, key: 'clock:remember', n: 10 }, { ip: '198.51.100.9' });
  assert.strictEqual(p.body.added, 10, 'another reader is not capped by the first');
  // the cap is a page's: the same reader can still react on another game
  assert.strictEqual((await press({ page: '/c64/paradroid/discoveries.html', key: 'x:new', n: 3 })).body.added, 3);

  // nothing stored names the reader
  const stored = JSON.stringify([...objects.values()].flatMap(o => [...o.storage.m]));
  assert.ok(!stored.includes('203.0.113.7') && !stored.includes('198.51.100.9'), 'no address is stored');

  // a new day: the cap starts again, and the old day's tallies are gone
  const page = objects.get(PAGE);
  const tallies = () => [...page.storage.m.keys()].filter(k => k.startsWith('u:'));
  assert.strictEqual(tallies().length, 2);
  for (let i = 0; i < 300; i++) page.storage.m.set('u:old' + i, 1);   // more than one delete() call's worth
  clock = new Date('2026-12-02T00:00:01Z');
  assert.strictEqual((await press({ page: PAGE, key: 'clock:remember', n: 10 })).body.added, 10);
  assert.strictEqual(tallies().length, 1, "only today's tally is kept");

  // a page holds at most MAX_KEYS counts, so made-up keys cannot fill it
  const other = '/c64/uridium/discoveries.html';
  for (let i = 0; i < MAX_KEYS; i++) {
    assert.strictEqual((await press({ page: other, key: `s${i}:new`, n: 1 }, { ip: 'ip' + i })).body.added, 1);
  }
  assert.strictEqual((await press({ page: other, key: 'one-more:new', n: 1 })).body.added, 0);
  assert.strictEqual((await press({ page: other, key: 's0:new', n: 1 })).body.added, 1, 'a count it has still grows');

  // the preflight a browser may send, and an address the Worker does not serve
  const pre = await W.default.fetch(new Request(`${api}/react`, { method: 'OPTIONS', headers: { Origin: SITE } }), env);
  assert.strictEqual(pre.status, 204);
  assert.strictEqual(pre.headers.get('Access-Control-Allow-Origin'), SITE);
  assert.strictEqual((await W.default.fetch(new Request(`${api}/`), env)).status, 404);

  console.log('OK - reactions Worker: counts presses from the site, refuses the rest, caps a reader a day, keeps no address');
})().catch(e => { console.error('FAIL:', e && e.stack || e); process.exit(1); });
