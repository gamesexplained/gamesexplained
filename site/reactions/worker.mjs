// Readers' reactions on gamesexplained.com: the count behind each button that closes a section of a
// game's tabs. site/lib/reactions.js asks for a page's counts once (GET /counts?page=) and sends a
// press as {page, key} (POST /react, as text/plain so that no preflight is needed). The build adds the
// buttons when site/config.json's "reactions" holds this Worker's address. GET /all returns every
// nonzero count in one request, for looking at what readers have pressed across the site.
//
// A count is a number of readers: each reader adds at most one to each count in a day, however often
// they press. Each page's counts live in a Durable Object of their own, named by the page's path,
// which stores them in SQLite on Cloudflare (the Workers Free plan offers that backend). Nothing that
// names a reader is kept: a reader is known by a hash of their address under a salt that is drawn at
// random each day and dropped the next, kept only for the day against each count they added to.
// A press counts only for a section the page has: the build writes each game's sections to
// reactions.json beside its tabs, and a page's object reads it again when a press names a section it
// does not know, at most once a minute, so made-up keys cannot fill a page.
//
// The dump comes from one more Durable Object, Aggregate. A page's object stays the record for its
// page; after a press that counts (or a repeat press by a reader already on the count), the Worker
// tells Aggregate the count's new total. Counts never fall, so Aggregate keeps the largest total it
// has seen for each count: a repeated or out-of-order telling cannot put a count back. If telling
// Aggregate fails, the press still counts on its page, and a later press on the same count, or the
// seed below, brings the dump back into line. POST /all/seed takes a list of pages and copies their
// counts from their own objects into Aggregate, which is how counts from before Aggregate existed,
// or any it missed, get in: kit/scripts/seed_reactions.py sends every page the site has. The seed
// can only copy what a page's object already holds, so it cannot invent a count.
//
// wrangler.toml beside this file names the Worker and its storage; .github/workflows/reactions.yml
// deploys it when this folder changes on main. kit/scripts/test_reactions_worker.js tests it.

const PAGE = /^\/[a-z0-9-]{1,40}\/[a-z0-9-]{1,80}\/[a-z0-9-]{1,80}\.html$/;   // a game's tab
const KEY = /^[A-Za-z0-9_.-]{1,80}:[a-z]{1,20}$/;   // a section's id, then the reaction (build.py REACTIONS)
const MAX_BODY = 1024;
const MAX_SEED_BODY = 16 * 1024;
const MAX_SEED_PAGES = 40;   // one seed request reads this many page objects, inside the subrequest limit
const REFRESH = 60 * 1000;   // the soonest a page's object reads the site's reactions.json again

function reply(body, status, origin, extra = {}) {
  const headers = { "Cache-Control": "no-store", Vary: "Origin", ...extra };
  if (body !== null) headers["Content-Type"] = "application/json";
  if (origin) headers["Access-Control-Allow-Origin"] = origin;
  return new Response(body === null ? null : JSON.stringify(body), { status, headers });
}

function from_site(origin, env) {
  return !!origin && String(env.ORIGINS || "").split(",").map(s => s.trim()).includes(origin);
}

function page_of(env, page) {
  return env.PAGES.get(env.PAGES.idFromName(page));
}

function aggregate_of(env) {
  return env.ALL.get(env.ALL.idFromName("all"));
}

// Tell Aggregate a count's new total. The page's object has already counted the press, so a failure
// here must not fail the press: the dump catches up on a later press on this count, or on a seed.
async function tell_aggregate(env, page, key, count) {
  try {
    await aggregate_of(env).fetch("https://all/set", { method: "POST", body: JSON.stringify({ page, key, count }) });
  } catch (e) {
    console.error("reactions: telling the aggregate failed", page, key, e && e.message);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const site = from_site(origin, env);
    const who = request.headers.get("CF-Connecting-IP") || "";
    if (request.method === "OPTIONS") {
      return reply(null, 204, site ? origin : "", {
        "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "86400" });
    }
    if (url.pathname === "/counts" && request.method === "GET") {   // public: any page may show them
      const page = url.searchParams.get("page") || "";
      if (!PAGE.test(page)) return reply({ error: "not a game's tab" }, 400, "*");
      // the site's own pages also learn which counts this reader has added to today
      const res = await page_of(env, page).fetch("https://page/counts", { method: "POST", body: JSON.stringify({ who: site ? who : null }) });
      return reply(await res.json(), 200, "*");
    }
    if (url.pathname === "/all" && request.method === "GET") {   // public: the same counts /counts shows, all at once
      const res = await aggregate_of(env).fetch("https://all/dump");
      return reply(await res.json(), 200, "*");
    }
    if (url.pathname === "/all/seed" && request.method === "POST") {
      if (Number(request.headers.get("Content-Length") || 0) > MAX_SEED_BODY) return reply({ error: "too long" }, 413, "*");
      let seed = null;
      try { seed = JSON.parse((await request.text()).slice(0, MAX_SEED_BODY)); } catch (e) { seed = null; }
      const pages = seed && seed.pages;
      if (!Array.isArray(pages) || pages.length > MAX_SEED_PAGES || pages.some(p => typeof p !== "string" || !PAGE.test(p))) {
        return reply({ error: `a seed is {pages: [a game's tab, ...]}, at most ${MAX_SEED_PAGES} pages` }, 400, "*");
      }
      const entries = [];
      for (const page of [...new Set(pages)]) {
        const res = await page_of(env, page).fetch("https://page/counts", { method: "POST", body: JSON.stringify({ who: null }) });
        const { counts } = await res.json();
        for (const [key, count] of Object.entries(counts || {})) {
          if (KEY.test(key) && Number.isInteger(count) && count > 0) entries.push({ page, key, count });
        }
      }
      const res = await aggregate_of(env).fetch("https://all/seed", { method: "POST", body: JSON.stringify({ entries }) });
      return reply(await res.json(), 200, "*");
    }
    if (url.pathname === "/react" && request.method === "POST") {
      if (!site) return reply({ error: "presses come from the site's own pages" }, 403, "");
      if (Number(request.headers.get("Content-Length") || 0) > MAX_BODY) return reply({ error: "too long" }, 413, origin);
      let press = null;
      try { press = JSON.parse((await request.text()).slice(0, MAX_BODY)); } catch (e) { press = null; }
      const { page, key } = press || {};
      if (typeof page !== "string" || !PAGE.test(page) || typeof key !== "string" || !KEY.test(key)) {
        return reply({ error: "a press is {page, key}" }, 400, origin);
      }
      const res = await page_of(env, page).fetch("https://page/add", { method: "POST", body: JSON.stringify({ page, key, who }) });
      const body = await res.json();
      // a reader already on the count tells Aggregate too, so a missed telling heals on their next press
      if (body.mine && Number.isInteger(body.count) && body.count > 0) await tell_aggregate(env, page, key, body.count);
      return reply(body, 200, origin);
    }
    return reply({ error: "not found" }, 404, "*");
  },
};

async function digest(text) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return Array.from(bytes.slice(0, 8), b => b.toString(16).padStart(2, "0")).join("");
}

function random_hex(n) {
  return Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, "0")).join("");
}

// Every page's counts in one object, for GET /all. Storage keys: "c:<page>\t<key>" a count's total,
// as its page's object last told it. Totals only ever rise, so a telling sets the larger of the old
// total and the new one; tellings are taken one at a time (serial) so two at once cannot read the
// same old total and write back the smaller. Nothing here names a reader.
export class Aggregate {
  constructor(state, env) {
    this.storage = state.storage;
    this.queue = Promise.resolve();
  }

  serial(job) {
    const run = this.queue.then(job, job);
    this.queue = run.catch(() => {});
    return run;
  }

  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === "/dump") return Response.json(await this.dump());
    if (path === "/set" || path === "/seed") {
      const body = await request.json();
      const entries = path === "/set" ? [body] : body.entries;
      return Response.json(await this.serial(() => this.take(entries || [])));
    }
    return new Response(null, { status: 404 });
  }

  async take(entries) {
    let kept = 0;
    for (const { page, key, count } of entries) {
      if (!PAGE.test(page || "") || !KEY.test(key || "") || !Number.isInteger(count) || count <= 0) continue;
      const at = "c:" + page + "\t" + key;
      if (count > ((await this.storage.get(at)) || 0)) await this.storage.put(at, count);
      kept++;
    }
    return { entries: kept };
  }

  async dump() {
    const counts = {};
    const reactions = {};
    let total = 0;
    for (const [at, count] of await this.storage.list({ prefix: "c:" })) {
      const [page, key] = at.slice(2).split("\t");
      (counts[page] ||= {})[key] = count;
      const reaction = key.slice(key.lastIndexOf(":") + 1);
      reactions[reaction] = (reactions[reaction] || 0) + count;
      total += count;
    }
    return { total, reactions, pages: Object.keys(counts).length, counts };
  }
}

// One page's counts. Storage keys: "c:<key>" a count, "known" the keys the page has and when they were
// read, "salt" the day's {day, value}, and "u:<hash>:<key>" that the reader with that hash has added
// to that count today. Presses are taken one at a time (serial): reading reactions.json waits on the
// network, and while it does the Durable Object's input gate lets other requests in, so without that a
// count read and the write after it could interleave with another press.
export class Page {
  static LIMITS = { REFRESH };   // for the test: a Worker module exports only handlers and classes

  constructor(state, env) {
    this.storage = state.storage;
    this.site = String((env && env.SITE) || "").replace(/\/+$/, "");
    this.now = () => new Date();
    this.queue = Promise.resolve();
  }

  serial(job) {
    const run = this.queue.then(job, job);
    this.queue = run.catch(() => {});
    return run;
  }

  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === "/counts") {
      const { who } = await request.json();
      const out = { counts: await this.counts() };
      if (typeof who === "string") out.mine = await this.mine(who);
      return Response.json(out);
    }
    if (path === "/add") {
      const { page, key, who } = await request.json();
      return Response.json(await this.serial(() => this.add(page, key, who)));
    }
    return new Response(null, { status: 404 });
  }

  today() {
    return this.now().toISOString().slice(0, 10);
  }

  async counts() {
    const out = {};
    for (const [k, v] of await this.storage.list({ prefix: "c:" })) out[k.slice(2)] = v;
    return out;
  }

  // the keys this reader has added to today
  async mine(who) {
    const salt = await this.storage.get("salt");
    if (!salt || salt.day !== this.today()) return [];
    const prefix = "u:" + await digest(salt.value + "|" + who) + ":";
    return [...(await this.storage.list({ prefix })).keys()].map(k => k.slice(prefix.length));
  }

  // whether the page has this key: a section of the page, and a reaction, as the build published them
  async known(page, key) {
    const known = await this.storage.get("known");
    if (known && known.keys.includes(key)) return true;
    if (known && this.now() - known.at < REFRESH) return false;
    const dir = page.slice(0, page.lastIndexOf("/") + 1), name = page.slice(dir.length);
    let keys = known ? known.keys : [];
    try {
      const res = await fetch(this.site + dir + "reactions.json", { cache: "no-store", signal: AbortSignal.timeout(5000) });
      if (res.ok) {
        const game = await res.json();
        keys = ((game.pages || {})[name] || []).flatMap(id => (game.reactions || []).map(r => id + ":" + r));
      }
    } catch (e) { /* the site did not answer: keep what was known, and try again after REFRESH */ }
    await this.storage.put("known", { at: this.now().getTime(), keys });
    return keys.includes(key);
  }

  // one more reader on a count, unless this reader is on it already today; {count, mine}, where mine
  // says whether the count holds this reader (it does not for a key the page does not have)
  async add(page, key, who) {
    let count = (await this.storage.get("c:" + key)) || 0;
    if (!(await this.known(page, key))) return { count, mine: false };
    const day = this.today();
    let salt = await this.storage.get("salt");
    if (!salt || salt.day !== day) {   // a new day: a new salt, and the old day's readers go
      const old = [...(await this.storage.list({ prefix: "u:" })).keys()];
      for (let i = 0; i < old.length; i += 128) await this.storage.delete(old.slice(i, i + 128));
      salt = { day, value: random_hex(16) };
      await this.storage.put("salt", salt);
    }
    const reader = "u:" + await digest(salt.value + "|" + who) + ":" + key;
    count = (await this.storage.get("c:" + key)) || 0;
    if (await this.storage.get(reader)) return { count, mine: true };
    count += 1;
    await this.storage.put({ ["c:" + key]: count, [reader]: 1 });
    return { count, mine: true };
  }
}
