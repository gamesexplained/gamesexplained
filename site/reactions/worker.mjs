// Readers' reactions on gamesexplained.com: the count behind each button that closes a discovery on
// a Discoveries page. site/lib/reactions.js asks for a page's counts once (GET /counts?page=) and
// sends each press as one number (POST /react, {page, key, n}, as text/plain so that no preflight is
// needed). The build adds the buttons when site/config.json's "reactions" holds this Worker's address.
//
// Each page's counts live in a Durable Object of its own, named by the page's path, which stores
// them in SQLite on Cloudflare (the Workers Free plan offers that backend). Nothing that names a
// reader is kept: a press is charged to a hash of the reader's address under a salt that is drawn at
// random each day and dropped the next, only to cap what one reader adds to one page in a day.
//
// wrangler.toml beside this file names the Worker and its storage; .github/workflows/reactions.yml
// deploys it when this folder changes on main. kit/scripts/test_reactions_worker.js tests it.

const PAGE = /^\/[a-z0-9-]{1,40}\/[a-z0-9-]{1,80}\/discoveries\.html$/;   // a game's Discoveries page
const KEY = /^[A-Za-z0-9_.-]{1,80}:[a-z]{1,20}$/;   // a section's id, then the reaction (build.py REACTIONS)
const MAX_PRESS = 100;   // the most one press adds (reactions.js stops a hold there)
const DAILY = 300;       // the most one reader adds to one page in a day
const MAX_KEYS = 400;    // the most counts one page holds, so made-up keys cannot fill it
const MAX_BODY = 1024;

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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const site = from_site(origin, env);
    if (request.method === "OPTIONS") {
      return reply(null, 204, site ? origin : "", {
        "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "86400" });
    }
    if (url.pathname === "/counts" && request.method === "GET") {   // public: any page may show them
      const page = url.searchParams.get("page") || "";
      if (!PAGE.test(page)) return reply({ error: "not a Discoveries page" }, 400, "*");
      const res = await page_of(env, page).fetch("https://page/counts");
      return reply(await res.json(), 200, "*");
    }
    if (url.pathname === "/react" && request.method === "POST") {
      if (!site) return reply({ error: "presses come from the site's own pages" }, 403, "");
      if (Number(request.headers.get("Content-Length") || 0) > MAX_BODY) return reply({ error: "too long" }, 413, origin);
      let press = null;
      try { press = JSON.parse((await request.text()).slice(0, MAX_BODY)); } catch (e) { press = null; }
      const { page, key, n } = press || {};
      if (typeof page !== "string" || !PAGE.test(page) || typeof key !== "string" || !KEY.test(key)
          || !Number.isInteger(n) || n < 1 || n > MAX_PRESS) {
        return reply({ error: "a press is {page, key, n} with n from 1 to " + MAX_PRESS }, 400, origin);
      }
      const who = request.headers.get("CF-Connecting-IP") || "";
      const res = await page_of(env, page).fetch("https://page/add", { method: "POST", body: JSON.stringify({ key, n, who }) });
      return reply(await res.json(), 200, origin);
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

// One page's counts. Storage keys: "c:<key>" a count, "keys" how many counts there are, "salt" the
// day's {day, value}, "u:<hash>" what the reader with that hash has added today. No other request
// runs while this one waits on its storage (the Durable Object's input gate), and the hash is worked
// out before the first count is read, so a count read and the write after it cannot interleave with
// another press.
export class Page {
  static LIMITS = { MAX_PRESS, DAILY, MAX_KEYS };   // for the test: a Worker module exports only handlers and classes

  constructor(state) {
    this.storage = state.storage;
    this.now = () => new Date();
  }

  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === "/counts") return Response.json({ counts: await this.counts() });
    if (path === "/add") {
      const { key, n, who } = await request.json();
      return Response.json(await this.add(key, n, who));
    }
    return new Response(null, { status: 404 });
  }

  async counts() {
    const out = {};
    for (const [k, v] of await this.storage.list({ prefix: "c:" })) out[k.slice(2)] = v;
    return out;
  }

  async add(key, n, who) {
    const day = this.now().toISOString().slice(0, 10);
    let salt = await this.storage.get("salt");
    if (!salt || salt.day !== day) {   // a new day: a new salt, and the old day's tallies go
      const old = [...(await this.storage.list({ prefix: "u:" })).keys()];
      for (let i = 0; i < old.length; i += 128) await this.storage.delete(old.slice(i, i + 128));
      salt = { day, value: random_hex(16) };
      await this.storage.put("salt", salt);
    }
    const tally = "u:" + await digest(salt.value + "|" + who);
    const used = (await this.storage.get(tally)) || 0;
    let count = (await this.storage.get("c:" + key)) || 0;
    const added = Math.max(0, Math.min(n, DAILY - used));
    if (!added) return { count, added };
    if (!count) {
      const keys = (await this.storage.get("keys")) || 0;
      if (keys >= MAX_KEYS) return { count, added: 0 };
      await this.storage.put("keys", keys + 1);
    }
    count += added;
    await this.storage.put({ ["c:" + key]: count, [tally]: used + added });
    return { count, added };
  }
}
