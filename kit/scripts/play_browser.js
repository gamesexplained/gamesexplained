'use strict';
// What a game's browser check needs to drive its built page in Chromium: the site served from this
// machine, and a browser. A browser check is a file in a game's folder whose name ends in
// -browser.js (games/spectrum/driller/port/test/fast-browser.js): it presses real keys on the page
// and watches what the page draws, which a test in node cannot, since the page's own code (how it
// holds keys, what it draws) runs only there. CI runs it after building the site,
// on a pull request that changes its game or anything shared (.github/workflows/ci.yml), with the runner's Chrome through playwright-core. Elsewhere it finds
// Playwright's client and a Chromium as kit/scripts/chromium.js says: `tools.py get-node` and
// `tools.py get-chromium` put both in tools/ (kit/INSTALL.md, "Browser checks").
//
//   const { start } = require('<repository>/kit/scripts/play_browser.js');
//   const { browser, base, stop } = await start(process.argv.slice(2));
//     argv      [<site>] [--chromium <path>]: the built site (default _site at the repository's
//               top), and the Chromium to launch (default the kit's in tools/, else Playwright's own)
//     browser   the browser launched; base the site's address, http://127.0.0.1:<port>
//     stop()    closes both
// start exits with a message and status 2 when the site has not been built, Playwright is missing
// or no browser starts: in CI, that fails the step, so a check that cannot run never passes.
// Every page the browser opens starts with the CRT screen off (site/lib/crt.js), as if the reader
// had switched it off: a browser with no graphics card reads the screen's WebGL picture back on the
// processor every frame, which held North & South's ending to 6 frames a second, where it runs at
// 50 with the screen off. A check of the screen itself switches it on with its button. With
// KIT_BROWSER_SLOWDOWN=<n> in the environment, every page runs with Chromium's processor slowed n
// times, as CI does for a new or changed check (.github/workflows/ci.yml), to show whether it
// passes only on a fast machine.
//
//   const clock = await pageClock(page);   // before page.goto
//     runs the page's time on Playwright's clock (page.clock): its timers, its animation frames,
//     Date and performance.now. Time passes as usual until clock.hold(). A widget that plays out
//     over time (a game's code run frame by frame, an animation) is checked on this clock, in the
//     page's own time, so that a slow machine shows the same frames as a fast one, only later. A
//     check that waits on the wall clock instead passes where it was written and fails on a slower
//     machine: Fist II's ending check polled for a room that is on the screen 114 frames and missed
//     it on 1 in 5 of CI's slower runners.
//   await clock.hold()
//     stops the page's time where it is. Hold it once the widget is ready to start: a page's fetch
//     takes real time, which a held clock does not wait for.
//   await clock.run(ms)
//     lets ms of the page's time pass, every animation frame of it (one each 16 ms), as fast as
//     this machine runs them
//   await clock.until(f, ms, keep, step)   // true once f() is; false if ms of the page's time pass first
//     runs the page's time step ms at a time (default 50) and asks the async f() before each step.
//     keep, a locator, is scrolled back on the screen first if it has left it, for a widget that
//     runs only while it is seen. A short state is caught if the page notes it as it happens (a
//     list of the steps it has shown, a counter), not by looking at the screen at the right
//     moment. An f() that reads much of the page (all of a machine's memory) takes a longer step.
//
//   const errors = watchErrors(page, base);   // or watchErrors(page, base, errors) to add a page
//     the page's uncaught errors and the errors the console logs for the site's own files, as they
//     come. A file from elsewhere (web fonts, analytics, the reactions counter) may not load where
//     a check runs, and Chromium logs each as "Failed to load resource: net::ERR_TUNNEL_CONNECTION_FAILED"
//     or as a CORS refusal, which says nothing about the page, so those are left out (#1021).
//     Assert it is empty at the end.
//
//   const n = await pictures(page.locator('#scene'), 1000);   // or pictures(locator, ms, [y0, y1])
//     how many different pictures a canvas shows over ms milliseconds, looked at inside the page
//     every 20 ms; with [y0, y1], only its pixel rows y0 to y1 - 1. 1 means it stood still. To
//     check that a picture moves, count its pictures rather than compare two looks: a figure that
//     goes back the way it came, or a picture that swaps between two states, shows a picture it
//     showed before, so two looks can match while it moves (two looks at Ghostbusters' streams a
//     second apart differed in 43 pixels, the Slimer coming back down past where it had gone up).
//     It looks on the page's own timers, so on a page whose clock pageClock holds it never ends:
//     count pictures on a page that has no pageClock.
//
//   await uncovered(page, () => locator.screenshot({ path }));
//     takes a picture with the page's floating controls (the tab bar, the search box, the Contents
//     button and its panel) out of sight, and puts them back: an element taller than the screen is
//     pictured with them painted across it. To judge how a page fits a phone, scroll to the place
//     and take page.screenshot(): a picture of an element taller than a phone's screen has been
//     seen with text cut off at its right that the screen itself showed whole (#1455).
const fs = require('fs'), http = require('http'), path = require('path');
const { playwright, launchOptions, NO_CLIENT, NO_BROWSER } = require('./chromium.js');
const ROOT = path.resolve(__dirname, '..', '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };

function args(argv) {
  const o = { site: path.join(ROOT, '_site'), chromium: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--chromium') o.chromium = argv[++i];
    else o.site = path.resolve(argv[i]);
  }
  return o;
}

function stopWith(message) { console.log('FAIL: ' + message); process.exit(2); }

async function start(argv) {
  const o = args(argv);
  if (!fs.existsSync(path.join(o.site, 'index.html'))) stopWith('no built site at ' + o.site + ': build it with python3 kit/scripts/build.py');
  const pw = playwright();
  if (!pw) stopWith(NO_CLIENT);
  const server = http.createServer((req, res) => {
    const f = path.join(o.site, decodeURIComponent(req.url.split('?')[0]));
    if (!f.startsWith(o.site) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  let browser;
  try { browser = await pw.chromium.launch(launchOptions(o.chromium)); }
  catch (e) { server.close(); stopWith('no browser: ' + String(e.message).split('\n')[0] + '\n' + NO_BROWSER); }
  prepare(browser, Number(process.env.KIT_BROWSER_SLOWDOWN) || 1);
  return {
    browser, base: 'http://127.0.0.1:' + server.address().port, site: o.site,
    async stop() { await browser.close(); server.close(); },
  };
}

// Every page from browser.newPage, and from a context's newPage, with the CRT screen off unless the
// reader's choice is already stored, and its processor slowed `slowdown` times
const CRT_OFF = () => { try { if (localStorage.getItem('gamesexplained.crt') === null) localStorage.setItem('gamesexplained.crt', '0'); } catch (e) { /* no storage */ } };
function prepare(browser, slowdown) {
  const done = new WeakSet();
  // the page's processor slowed, once, and its CRT screen off where its context has not done that
  const ready = async (page, crt) => {
    if (!done.has(page)) {
      done.add(page);
      if (crt) await page.addInitScript(CRT_OFF);
      if (slowdown > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: slowdown });
    }
    return page;
  };
  const newPage = browser.newPage.bind(browser), newContext = browser.newContext.bind(browser);
  browser.newContext = async (options) => {
    const context = await newContext(options);
    await context.addInitScript(CRT_OFF);
    const contextPage = context.newPage.bind(context);
    context.newPage = async () => ready(await contextPage(), false);
    return context;
  };
  // Playwright's browser.newPage makes its page through browser.newContext, which readies it;
  // this readies one from a Playwright that does not
  browser.newPage = async (options) => ready(await newPage(options), true);
}

async function pageClock(page) {
  await page.clock.install();
  const onScreen = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
  return {
    // pauseAt takes a time to come, which the page's running clock can pass before the call
    // arrives, so a later one is tried
    async hold() {
      for (const ahead of [250, 2000]) {
        try { return await page.clock.pauseAt(await page.evaluate(() => Date.now()) + ahead); }
        catch (e) { if (ahead === 2000 || !/to the past/.test(e.message)) throw e; }
      }
    },
    async run(ms) { await page.clock.runFor(ms); },
    async until(f, ms, keep = null, step = 50) {
      for (let t = 0; ; t += step) {
        if (keep && !(await keep.evaluate(onScreen))) await keep.scrollIntoViewIfNeeded();
        if (await f()) return true;
        if (t >= ms) return false;
        await page.clock.runFor(step);
      }
    },
  };
}

// Whether a console message is about a file from another site than the page at `base`: a web font,
// analytics or the reactions counter, which may not load where a check runs (shoot.js leaves those
// out of its count too). Chromium files a request that another site refused under CORS at the page
// itself, so the address the message names is the one that counts.
const REFUSED = /^Access to [\w ]+ at '([^']+)' from origin '[^']*' has been blocked by CORS policy/;
function elsewhere(m, base) {
  const refused = REFUSED.exec((m.text && m.text()) || '');
  const at = refused ? refused[1] : ((m.location && m.location()) || {}).url || '';
  if (!/^https?:\/\//.test(at)) return false;
  try { return new URL(at).origin !== new URL(base).origin; } catch (e) { return true; }
}

function watchErrors(page, base, errors = []) {
  page.on('pageerror', e => errors.push(String(e.message || e)));
  page.on('console', m => {
    if (m.type() === 'error' && !elsewhere(m, base)) {
      const at = ((m.location && m.location()) || {}).url;
      errors.push(m.text() + (at ? ' (' + at + ')' : ''));
    }
  });
  return errors;
}

// The look pictures() runs inside the page, on the canvas: it is sent to the page as its text, so
// it uses nothing from this file
function look(c, { ms, rows }) {
  const x = c.getContext('2d'), y0 = rows ? rows[0] : 0, h = rows ? rows[1] - rows[0] : c.height;
  const seen = new Set(), t0 = performance.now();
  return new Promise(done => {
    (function again() {
      const d = x.getImageData(0, y0, c.width, h).data;
      let s = 0;
      for (let i = 0; i < d.length; i += 4) s = (s * 31 + d[i] + d[i + 1] * 7 + d[i + 2] * 13) >>> 0;
      seen.add(s);
      if (performance.now() - t0 < ms) setTimeout(again, 20); else done(seen.size);
    })();
  });
}
function pictures(locator, ms = 1000, rows = null) { return locator.evaluate(look, { ms, rows }); }

const FLOATING = '.gametabs, .sitesearch, .pagenav, .pagenav-btn, .pagenav-scrim';
async function uncovered(page, take) {
  const hide = (on) => page.evaluate(([on, css]) => {
    let s = document.getElementById('kit-uncovered');
    if (!on) { if (s) s.remove(); return; }
    if (!s) { s = document.createElement('style'); s.id = 'kit-uncovered'; document.head.append(s); }
    s.textContent = css;
  }, [on, `${FLOATING} { visibility: hidden !important; transition: none !important; }`]);
  await hide(true);
  try { return await take(); } finally { await hide(false); }
}

// prepare is start()'s, exported for kit/scripts/test_page_clock.js
module.exports = { start, watchErrors, elsewhere, pictures, pageClock, uncovered, prepare };
