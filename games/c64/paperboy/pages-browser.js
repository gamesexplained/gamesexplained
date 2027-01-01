'use strict';
// Drives the Paperboy pages in Chromium: every scene draws and its controls do what they say, at a
// desktop and a phone width. The scenes play out on the page's own clock, run on by
// the check, and the page keeps every line a scene has shown, so a slow machine sees what a fast one does.
const assert = require('assert');
const { start, watchErrors, pageClock } = require('../../../kit/scripts/play_browser.js');
(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 380]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } }), errors = [];
      // The kit server has no site icon. Chromium may request it on its own.
      await page.route('**/favicon.ico', r => r.fulfill({status: 204}));
      watchErrors(page, base, errors);
      await page.addInitScript(() => {                       // what each scene has said, in order
        window.said = {};
        new MutationObserver((ms) => { for (const m of ms) { const e = (m.target.nodeType === 1 ? m.target : m.target.parentElement)?.closest('.pb-stat'); if (e) (window.said[e.closest('.plate').id] ||= []).push(e.textContent); } }).observe(document, { subtree: true, childList: true, characterData: true });
      });
      const clock = await pageClock(page);
      const go = async (p) => {
        await page.goto(`${base}/c64/paperboy/${p}.html`, { waitUntil: 'load' });
        assert((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, p + ' fits the width');
      };
      // again until it stays: the pictures above it are drawn as they come near, and push it down
      const see = (id) => page.locator('#' + id).evaluate(async (e) => { for (let still = 0; still < 5;) { const y = e.getBoundingClientRect().top; e.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 100)); still = Math.abs(e.getBoundingClientRect().top - y) < 2 ? still + 1 : 0; } });
      // the listing is fetched in real time
      const ready = (id) => page.waitForFunction((i) => { const e = document.querySelector('#' + i + ' .pb-stat'); return e && !/^Loading/.test(e.textContent); }, id, { timeout: 90000, polling: 100 });
      const scene = async (id) => { await see(id); await ready(id); };
      const says = async (id, re) => assert(await clock.until(() => page.evaluate(([i, r]) => [...(window.said[i] || []), document.querySelector('#' + i + ' .pb-stat').textContent].some((t) => new RegExp(r).test(t)), [id, re.source]), 60000, page.locator('#' + id), 100), `${id} says ${re}`);
      const press = async (id, v) => { await page.evaluate((i) => { window.said[i] = []; }, id); await page.locator(`#${id} [data-go="${v}"]`).click(); };
      const moves = async (id, what) => {
        const seen = new Set();
        for (let k = 0; k < 12; k++) { await clock.run(80); seen.add(await page.locator(`#${id} canvas`).first().evaluate((c) => c.toDataURL())); }
        assert(seen.size > 3, what);
      };
      await go('index');
      await go('sound');
      await page.waitForFunction(() => ['pb-tunes', 'pb-effects', 'pb-unheard'].map((i) => document.querySelectorAll(`#${i} [data-tune]`).length).join() === '5,6,3', null, { timeout: 20000 });

      await go('how-it-works');
      await scene('pb-throw'); await says('pb-throw', /Throw when the bike is level/); await moves('pb-throw', 'the street rolls'); await page.locator('#pb-fire').click(); await says('pb-throw', /In the air/);
      await page.evaluate(() => { window.said['pb-throw'] = []; }); await page.locator('#pb-throw [data-go="256"]').click(); await page.locator('#pb-throw .pb-view').click(); await page.keyboard.press('Space'); await says('pb-throw', /In the air/);
      await scene('pb-flight'); await says('pb-flight', /stays level/); await press('pb-flight', '2'); await says('pb-flight', /runs on ahead/);
      await scene('pb-slant'); await says('pb-slant', /As played/); await page.locator('#pb-lean').fill('0'); await says('pb-slant', /As stored/); await moves('pb-slant', 'the street moves');
      await scene('pb-crash'); await page.waitForFunction(() => document.querySelector('#pb-crash select').options.length > 5); await says('pb-crash', /do not touch, and the game calls it a crash/); await page.locator('#pb-through').click(); await says('pb-crash', /lets you ride through/); await page.locator('#pb-foe [data-step="1"]').click(); assert(await page.locator('#pb-nowhere').isDisabled());

      await go('discoveries');
      await scene('pb-99'); await says('pb-99', /bonus of 0/); await moves('pb-99', 'the ride moves'); if (width > 1000) { await says('pb-99', /3 on the bonus/); await says('pb-99', /3 less 4 is 99/); await press('pb-99', 'fixed'); await says('pb-99', /what was meant/); }
      await scene('pb-door'); await press('pb-door', 'brake'); await says('pb-door', /On the doorstep/);
      await scene('pb-both'); await says('pb-both', /250 more/);
      await scene('pb-resub'); await press('pb-resub', '6'); await says('pb-resub', /still takes no paper/);

      await go('levels');
      await scene('pb-ride'); await moves('pb-ride', 'the street moves'); await page.locator('#pb-day [data-step="1"]').click(); assert.strictEqual(await page.locator('#pb-day select').evaluate((e) => e.selectedIndex), 1);
      await scene('pb-course'); await says('pb-course', /clock/); await moves('pb-course', 'the course moves');

      await go('graphics');
      await scene('pb-frames'); await says('pb-frames', /most at once/); await moves('pb-frames', 'the ride moves');
      await scene('pb-news'); await says('pb-news', /Seven days done/); await press('pb-news', 'fired'); await says('pb-news', /made the papers/);
      assert.deepStrictEqual(errors, []);
      await page.close();
    }
    console.log('paperboy: the pages hold in the browser');
  } finally { await stop(); }
})().catch((e) => { console.error(e); process.exit(1); });
