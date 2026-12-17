#!/usr/bin/env node
// The Worker behind readers' reactions (site/reactions/worker.mjs), run in Node against a stand-in
// for Cloudflare's Durable Object storage and for the site's reactions.json files: a press from the
// site's own pages adds one reader to a count, and a reader who presses again the same day adds
// nothing, also when the presses arrive at once; the site's pages learn which counts the reader is
// on, and other sites do not; a press from elsewhere, one that is not {page, key}, or one naming a
// section the page does not have counts nothing, so made-up keys cannot fill a page; a section the
// site gains later counts once its reactions.json says so; a new day lets a reader count again and
// drops the old day's readers; the aggregate dump holds every page's totals in one answer, catches
// up after a failed telling, and takes a seed copied from the pages' own objects; and nothing
// stored holds the reader's address.
'use strict';
const assert = require('assert');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..', '..');
const SITE = 'https://gamesexplained.com';
const PAGE = '/c64/wizball/discoveries.html';

// The storage calls worker.mjs makes, on a Map; delete() refuses more than 128 keys, as Cloudflare's does.
// Each call lets other requests run before it answers (turn), as nothing but the Worker's own care
// would stop them, so presses that arrive at once interleave wherever the Worker lets them.
const turn = () => new Promise(r => setImmediate(r));
class Storage {
  constructor() { this.m = new Map(); }
  async get(k) { await turn(); return this.m.get(k); }
  async put(k, v) {
    await turn();
    if (typeof k === 'object') { for (const [a, b] of Object.entries(k)) this.m.set(a, b); }
    else this.m.set(k, v);
  }
  async delete(k) {
    await turn();
    const ks = Array.isArray(k) ? k : [k];
    assert.ok(ks.length <= 128, 'storage.delete takes at most 128 keys');
    let n = 0;
    for (const x of ks) n += this.m.delete(x) ? 1 : 0;
    return Array.isArray(k) ? n : n > 0;
  }
  async list({ prefix = '' } = {}) {
    await turn();
    return new Map([...this.m].filter(([k]) => k.startsWith(prefix)).sort(([a], [b]) => (a < b ? -1 : 1)));
  }
}

(async () => {
  const W = await import(pathToFileURL(path.join(ROOT, 'site', 'reactions', 'worker.mjs')).href);
  const { REFRESH } = W.Page.LIMITS;
  // the runtime refuses a Worker module that exports anything but handlers and classes
  for (const [name, v] of Object.entries(W)) {
    assert.ok(typeof v === 'function' || (name === 'default' && typeof v.fetch === 'function'), `worker.mjs exports ${name}, which Cloudflare refuses`);
  }

  // the site: each game's reactions.json, as build.py add_reactions writes it, slow to answer so that
  // presses arriving at once meet while it is read; down when site.up is false
  const SITE_URL = 'https://gamesexplained.example';
  const site = { up: true, reads: 0, games: {
    '/c64/wizball/': { reactions: ['new', 'wow'], pages: { 'discoveries.html': ['clock', 'remember'], 'index.html': ['frame'] } },
    '/c64/paradroid/': { reactions: ['new', 'wow'], pages: { 'discoveries.html': ['x'] } },
  } };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (!String(url).startsWith(SITE_URL)) return realFetch(url, init);
    site.reads++;
    await new Promise(r => setTimeout(r, 5));
    if (!site.up) throw new TypeError('fetch failed');
    const game = site.games[String(url).slice(SITE_URL.length).replace(/reactions\.json$/, '')];
    return game ? Response.json(game) : new Response('Not Found', { status: 404 });
  };

  const objects = new Map();
  const aggregate = new W.Aggregate({ storage: new Storage() }, {});
  let aggregate_down = false;
  let clock = new Date('2026-12-01T10:00:00Z');
  const env = {
    ORIGINS: SITE + ',https://www.gamesexplained.com',
    SITE: SITE_URL + '/',
    PAGES: {
      idFromName: name => name,
      get: id => {
        if (!objects.has(id)) {
          const o = new W.Page({ storage: new Storage() }, env);
          o.now = () => clock;
          objects.set(id, o);
        }
        const o = objects.get(id);
        return { fetch: (u, init) => o.fetch(new Request(u, init)) };
      },
    },
    ALL: {
      idFromName: name => name,
      get: () => ({ fetch: (u, init) => {
        if (aggregate_down) throw new Error('aggregate down');
        return aggregate.fetch(new Request(u, init));
      } }),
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
  async function dump() {
    const r = await W.default.fetch(new Request(`${api}/all`), env);
    return { status: r.status, cors: r.headers.get('Access-Control-Allow-Origin'), body: await r.json() };
  }
  async function seed(pages) {
    const r = await W.default.fetch(new Request(`${api}/all/seed`, { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pages }) }), env);
    return { status: r.status, body: await r.json() };
  }

  // a page nobody has pressed on has no counts, and anyone may read them
  let c = await counts();
  assert.strictEqual(c.status, 200);
  assert.deepStrictEqual(c.body, { counts: {} });
  assert.strictEqual(c.cors, '*');
  assert.deepStrictEqual((await counts(PAGE, { origin: SITE })).body, { counts: {}, mine: [] });
  assert.strictEqual((await counts('/c64/wizball/../index.html')).status, 400, 'only a game\'s tabs have counts');
  assert.strictEqual((await counts('/c64/wizball/index.html')).status, 200, 'How it works has counts too');
  assert.deepStrictEqual((await dump()).body, { total: 0, reactions: {}, pages: 0, counts: {} }, 'the dump starts empty');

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

  // the dump holds every page's totals in one answer, and anyone may read it
  let dumped = await dump();
  assert.strictEqual(dumped.status, 200);
  assert.strictEqual(dumped.cors, '*');
  assert.deepStrictEqual(dumped.body, { total: 5, reactions: { new: 4, wow: 1 }, pages: 2, counts: {
    '/c64/paradroid/discoveries.html': { 'x:new': 1 },
    '/c64/wizball/discoveries.html': { 'clock:new': 2, 'clock:wow': 1, 'remember:new': 1 },
  } });

  // a press still counts on its page when the aggregate cannot be told, and the reader's next
  // press on that count brings the dump back into line
  aggregate_down = true;
  const quiet = console.error;
  console.error = () => {};
  try {
    assert.deepStrictEqual((await press({ page: PAGE, key: 'remember:new' }, { ip: B })).body, { count: 2, mine: true });
  } finally { console.error = quiet; }
  aggregate_down = false;
  assert.strictEqual((await dump()).body.counts[PAGE]['remember:new'], 1, 'the dump missed the telling');
  assert.deepStrictEqual((await press({ page: PAGE, key: 'remember:new' }, { ip: B })).body, { count: 2, mine: true });
  assert.strictEqual((await dump()).body.counts[PAGE]['remember:new'], 2, 'the repeat press healed the dump');

  // presses that arrive at once: one reader's are still one, and many readers' are each counted
  const burst = (key, ip) => Promise.all(Array.from({ length: 20 }, (_, i) => press({ page: PAGE, key }, { ip: ip || `192.0.2.${i + 1}` })));
  let all = await burst('remember:wow', A);
  assert.ok(all.every(r => r.body.mine), 'every press of the burst is the reader\'s');
  assert.strictEqual((await counts()).body.counts['remember:wow'], 1, '20 presses at once from one reader are one');
  all = await burst('remember:wow');
  assert.strictEqual((await counts()).body.counts['remember:wow'], 21, '20 readers at once are 20');
  assert.deepStrictEqual(all.map(r => r.body.count).sort((x, y) => x - y), Array.from({ length: 20 }, (_, i) => i + 2), 'none of them is lost');

  // the site's pages learn which counts this reader is on; another site, or no Origin, does not
  assert.deepStrictEqual((await counts(PAGE, { origin: SITE })).body.mine.sort(), ['clock:new', 'clock:wow', 'remember:new', 'remember:wow']);
  assert.deepStrictEqual((await counts(PAGE, { origin: SITE, ip: B })).body.mine.sort(), ['clock:new', 'remember:new']);
  assert.ok(!('mine' in (await counts(PAGE, { origin: 'https://example.com' })).body), 'another site learns nothing of the reader');
  assert.ok(!('mine' in (await counts()).body), 'a request with no Origin learns nothing of the reader');

  // presses from elsewhere, or that are not a press, count nothing
  for (const [why, body, opts, status] of [
    ['another site', { page: PAGE, key: 'clock:new' }, { origin: 'https://example.com', ip: '192.0.2.200' }, 403],
    ['no Origin', { page: PAGE, key: 'clock:new' }, { origin: '', ip: '192.0.2.200' }, 403],
    ['not a game\'s tab', { page: '/c64/wizball/', key: 'clock:new' }, { ip: '192.0.2.200' }, 400],
    ['a page in a deeper folder', { page: '/c64/wizball/reference/a.html', key: 'clock:new' }, { ip: '192.0.2.200' }, 400],
    ['no key', { page: PAGE }, { ip: '192.0.2.200' }, 400],
    ['a key with no reaction', { page: PAGE, key: 'clock' }, { ip: '192.0.2.200' }, 400],
    ['a key with a space', { page: PAGE, key: 'clo ck:new' }, { ip: '192.0.2.200' }, 400],
    ['not JSON', 'clock:new', { ip: '192.0.2.200' }, 400],
  ]) {
    assert.strictEqual((await press(body, opts)).status, status, why);
  }

  // a section the page does not have counts nothing, so made-up keys cannot fill a page; the site
  // is read again at most once in REFRESH however many there are
  const before = JSON.stringify((await counts()).body.counts);
  const reads = site.reads;
  for (const [why, key] of [['a made-up section', 'made-up:new'], ['a made-up reaction', 'clock:meh'],
    ['a section of another tab', 'frame:new']]) {
    assert.deepStrictEqual((await press({ page: PAGE, key })).body, { count: 0, mine: false }, why);
  }
  for (let i = 0; i < 400; i++) await press({ page: PAGE, key: `s${i}:new` }, { ip: '192.0.2.' + (i % 250) });
  assert.strictEqual(JSON.stringify((await counts()).body.counts), before, 'nothing made up was counted');
  assert.ok(site.reads - reads <= 1, `the site was read ${site.reads - reads} times for 403 made-up keys`);
  assert.deepStrictEqual((await press({ page: PAGE, key: 'clock:new' }, { ip: '192.0.2.201' })).body, { count: 3, mine: true }, 'the real sections still count');

  // a section the site gains counts once the site says so, and not until REFRESH has passed
  site.games['/c64/wizball/'].pages['discoveries.html'].push('late');
  assert.strictEqual((await press({ page: PAGE, key: 'late:new' })).body.mine, false);
  clock = new Date(clock.getTime() + REFRESH);
  assert.deepStrictEqual((await press({ page: PAGE, key: 'late:new' })).body, { count: 1, mine: true });
  // with the site down, the sections already known still count, and a new one waits for it
  site.up = false;
  site.games['/c64/wizball/'].pages['discoveries.html'].push('later');
  clock = new Date(clock.getTime() + REFRESH);
  assert.deepStrictEqual((await press({ page: PAGE, key: 'later:new' })).body, { count: 0, mine: false });
  assert.deepStrictEqual((await press({ page: PAGE, key: 'clock:wow' }, { ip: B })).body, { count: 2, mine: true });
  site.up = true;
  clock = new Date(clock.getTime() + REFRESH);
  assert.deepStrictEqual((await press({ page: PAGE, key: 'later:new' })).body, { count: 1, mine: true });
  // a game with no reactions.json takes no presses
  assert.deepStrictEqual((await press({ page: '/c64/uridium/discoveries.html', key: 'x:new' })).body, { count: 0, mine: false });

  // a seed copies a page's counts from its own object, for counts the aggregate never heard of;
  // it takes only a game's tabs, and only so many pages at once
  objects.get('/c64/uridium/discoveries.html').storage.m.set('c:x:new', 5);
  assert.deepStrictEqual((await seed(['/c64/uridium/discoveries.html'])).body, { entries: 1 });
  assert.strictEqual((await dump()).body.counts['/c64/uridium/discoveries.html']['x:new'], 5);
  assert.strictEqual((await seed(['/c64/uridium/'])).status, 400, 'a seed names tabs');
  assert.strictEqual((await seed(Array.from({ length: 41 }, () => PAGE))).status, 400, 'a seed is bounded');

  // nothing stored names the reader
  const stored = JSON.stringify([...objects.values(), aggregate].flatMap(o => [...o.storage.m]));
  assert.ok(!stored.includes(A) && !stored.includes(B), 'no address is stored');

  // a new day: the reader counts again, and only today's readers are kept
  const page = objects.get(PAGE);
  const readers = () => [...page.storage.m.keys()].filter(k => k.startsWith('u:'));
  for (let i = 0; i < 300; i++) page.storage.m.set('u:old' + i + ':x:new', 1);   // more than one delete() call's worth
  clock = new Date('2026-12-02T00:00:01Z');
  assert.deepStrictEqual((await counts(PAGE, { origin: SITE })).body.mine, [], "yesterday's presses are not today's");
  assert.deepStrictEqual((await press({ page: PAGE, key: 'clock:new' })).body, { count: 4, mine: true });
  assert.deepStrictEqual((await press({ page: PAGE, key: 'clock:new' })).body, { count: 4, mine: true });
  assert.strictEqual(readers().length, 1, "only today's readers are kept");

  // after all of that, the dump is the pages' counts added up
  assert.deepStrictEqual((await dump()).body, { total: 37, reactions: { new: 14, wow: 23 }, pages: 3, counts: {
    '/c64/paradroid/discoveries.html': { 'x:new': 1 },
    '/c64/uridium/discoveries.html': { 'x:new': 5 },
    '/c64/wizball/discoveries.html': { 'clock:new': 4, 'clock:wow': 2, 'late:new': 1, 'later:new': 1,
      'remember:new': 2, 'remember:wow': 21 },
  } });

  // the preflight a browser may send, and an address the Worker does not serve
  const pre = await W.default.fetch(new Request(`${api}/react`, { method: 'OPTIONS', headers: { Origin: SITE } }), env);
  assert.strictEqual(pre.status, 204);
  assert.strictEqual(pre.headers.get('Access-Control-Allow-Origin'), SITE);
  assert.strictEqual((await W.default.fetch(new Request(`${api}/`), env)).status, 404);

  console.log('OK - reactions Worker: counts each reader once a day, also at once, takes only the sections a page has, dumps every total at once, keeps no address');
})().catch(e => { console.error('FAIL:', e && e.stack || e); process.exit(1); });
