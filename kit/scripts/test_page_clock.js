'use strict';
// A self-test of pageClock() and of how start() readies each page, in kit/scripts/play_browser.js,
// on stand-ins for Playwright's page and browser, so it needs no browser: until() runs the page's
// time 50 ms at a time and asks before each step, stops as soon as it is told yes, gives up after
// the time it is given, and scrolls the widget back only when it has left the screen; hold()
// tries a later time when the running clock has passed the first; every page, from the browser or
// from a context, starts with the CRT screen off, once, and is slowed only when asked.
// Exits 1 on any failure.  node kit/scripts/test_page_clock.js
const { pageClock, prepare } = require('./play_browser.js');
let fails = 0;
const check = (what, ok, detail = '') => { if (!ok) { fails++; console.log('FAIL', what, detail); } else console.log('ok  ', what); };

// A page whose clock is Playwright's as far as pageClock uses it, keeping a log of the calls
function stand(now = 1000) {
  const log = [];
  const page = {
    log, now,
    clock: {
      async install() { log.push('install'); },
      async pauseAt(t) { log.push(['pauseAt', t]); if (t <= page.now) throw new Error('clock.pauseAt: Error: Cannot fast-forward to the past'); page.now = t; },
      async runFor(ms) { log.push(['runFor', ms]); page.now += ms; },
    },
    async evaluate(fn) { return page.now; },
  };
  return page;
}
// A locator for a widget on the screen or off it; it counts its scrolls
function widget(seen) {
  const w = { seen, scrolls: 0 };
  w.locator = { evaluate: async () => w.seen, scrollIntoViewIfNeeded: async () => { w.scrolls++; w.seen = true; } };
  return w;
}

(async () => {
  let page = stand();
  let clock = await pageClock(page);
  check('the clock is installed when it is made', page.log[0] === 'install');

  await clock.hold();
  check('hold() stops the page time a little ahead of where it is', page.now > 1000 && page.now <= 1250, String(page.now));

  // f() is yes once 300 ms of the page's time have passed
  let start = page.now, asked = 0;
  let yes = await clock.until(async () => { asked++; return page.now - start >= 300; }, 1000);
  check('until() is told yes', yes === true);
  check('it runs the time 50 ms at a time and stops at the yes', page.now - start === 300, String(page.now - start));
  check('it asks before each step', asked === 7, String(asked));

  start = page.now;
  yes = await clock.until(async () => false, 400);
  check('until() gives up after the time it is given', yes === false && page.now - start === 400, String(page.now - start));

  start = page.now;
  yes = await clock.until(async () => true, 400);
  check('a yes at the start costs no time', yes === true && page.now === start);

  const on = widget(true);
  await clock.until(async () => false, 200, on.locator);
  check('a widget on the screen is not scrolled', on.scrolls === 0, String(on.scrolls));
  const off = widget(false);
  await clock.until(async () => false, 200, off.locator);
  check('a widget off the screen is scrolled back, once', off.scrolls === 1, String(off.scrolls));

  // the running clock passes the first time asked for: hold() asks for a later one
  page = stand();
  clock = await pageClock(page);
  let first = true;
  page.evaluate = async () => { const t = page.now; if (first) { first = false; page.now += 400; } return t; };
  await clock.hold();
  const pauses = page.log.filter((e) => e[0] === 'pauseAt');
  check('hold() tries a later time when the clock has passed the first', pauses.length === 2 && page.now === pauses[1][1], JSON.stringify(pauses));

  // start() readies every page: the CRT screen off, once, and the processor slowed when asked
  const browserStand = (slowdown) => {
    const made = { scripts: [], throttles: [] };
    const pageOf = (context) => {
      const p = { addInitScript: async (f) => made.scripts.push(['page', f]), context: () => context };
      return p;
    };
    const context = {
      addInitScript: async (f) => made.scripts.push(['context', f]),
      newCDPSession: async () => ({ send: async (m, o) => made.throttles.push([m, o.rate]) }),
    };
    context.newPage = async () => pageOf(context);
    const browser = {
      async newContext() { return context; },
      // as Playwright's own does, through this.newContext
      async newPage(o) { const c = await this.newContext(o); return c.newPage(); },
    };
    prepare(browser, slowdown);
    return { browser, made };
  };
  let b = browserStand(1);
  await b.browser.newPage({});
  check('a page from the browser starts with the CRT screen off, once',
    b.made.scripts.length === 1 && String(b.made.scripts[0][1]).includes("'gamesexplained.crt', '0'"), JSON.stringify(b.made.scripts.map((s) => s[0])));
  check('it is not slowed unless asked', b.made.throttles.length === 0);
  b = browserStand(4);
  await b.browser.newPage({});
  check('a page from the browser is slowed 4 times when asked, once', JSON.stringify(b.made.throttles) === '[["Emulation.setCPUThrottlingRate",4]]', JSON.stringify(b.made.throttles));
  b = browserStand(4);
  const ctx = await b.browser.newContext({});
  await ctx.newPage();
  check('a page from a context is readied the same way',
    b.made.scripts.length === 1 && b.made.throttles.length === 1, JSON.stringify([b.made.scripts.length, b.made.throttles.length]));

  console.log(fails ? `${fails} failed` : 'all passed');
  process.exit(fails ? 1 : 0);
})();
