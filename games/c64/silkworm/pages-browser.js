'use strict';
// Drives the Silkworm pages in Chromium: every scene draws and its buttons do what they say, at a
// desktop and a phone width.
const assert = require('assert');
const { start, watchErrors, pictures } = require('../../../kit/scripts/play_browser.js');
// A canvas has moved once it has shown n different pictures. A slow computer draws few a second, so
// it gets half a minute to show them.
const moves = async (loc, n, what) => assert(await loc.evaluate(async (c, n) => {
  const seen = new Set(), t = performance.now();
  while (seen.size < n && performance.now() - t < 30000) { await new Promise(requestAnimationFrame); seen.add(c.toDataURL()); }
  return seen.size;
}, n) >= n, what);
(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 380]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } }), errors = [];
      watchErrors(page, base, errors);
      const go = (p) => page.goto(`${base}/c64/silkworm/${p}.html`, { waitUntil: 'load' });
      const says = (id, re, ms = 60000) => page.waitForFunction(([i, r]) => new RegExp(r).test(document.querySelector('#' + i + ' .sw-stat').textContent), [id, re.source], { timeout: ms });
      const see = async (id) => { await page.locator('#' + id).first().evaluate((e) => e.scrollIntoView({ block: 'center' })); };
      const fits = async (p) => assert((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, p + ' fits the width');
      await go('index'); await fits('index');
      await go('how-it-works'); await fits('how-it-works');
      const plate = (id) => `div.plate#${id}`;
      const seePlate = (id) => page.locator(plate(id)).evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await seePlate('sw-goose'); await says('sw-goose', /parts are in the air/);
      await moves(page.locator('#sw-goose canvas'), 4, 'the goose moves');
      await page.locator('#sw-goose [data-go=early]').click(); await says('sw-goose', /two tokens/);
      await seePlate('sw-attack'); await page.locator('#sw-a').selectOption('tank'); await says('sw-attack', /Forty hits/);
      assert.strictEqual(+(await page.locator('#sw-w').inputValue()) % 2, 1, 'the tank comes in an even wave');
      await seePlate('sw-list'); await page.locator('#sw-lw').selectOption('3'); assert.strictEqual(await page.locator('#sw-tape .sw-in').count(), 4);
      await page.locator('#sw-roll').click(); assert.match(await page.locator('#sw-ltext').textContent(), /Drawn: /);
      assert.strictEqual(await page.locator('#sw-hard tr').count(), 12);
      await seePlate('sw-jeep'); await says('sw-jeep', /position 1 /); await page.locator("#sw-jeep [data-hold=\"17\"]").click(); await says("sw-jeep", /position 12/); await page.locator('#sw-jeep [data-hold="18"]').click(); await says("sw-jeep", /position 1 /);
      await go('sound'); await fits('sound');
      await go('discoveries'); await fits('discoveries');
      await seePlate('sw-cutboss'); await says('sw-cutboss', /third boss/);
      await seePlate('sw-life'); await says('sw-life', /extra life has arrived/); await page.locator('#sw-life [data-go=off]').click(); await says('sw-life', /Nothing happens/);
      if (width > 1000) { await seePlate('sw-crash'); await page.locator('#sw-cplay:not([disabled])').click(); await says('sw-crash', /written over the program/, 240000); await says('sw-crash', /has stopped/); }
      await go('levels'); await fits('levels'); await page.waitForFunction(() => document.querySelectorAll('#sw-waves tr').length === 12);
      await page.locator('#sw-next').click(); assert.strictEqual(await page.locator('#sw-wave').inputValue(), '1');
      await page.locator('#sw-field').scrollIntoViewIfNeeded(); await moves(page.locator('#sw-field'), 6, 'the landscape rolls');
      await go('graphics'); await fits('graphics'); await page.waitForFunction(() => document.querySelectorAll('#sw-cast figure').length > 25);
      await seePlate('sw-mux'); await says('sw-mux', /objects, in \d groups/);
      await page.locator('#sw-freeze').click(); await page.waitForTimeout(500); assert.strictEqual(await pictures(page.locator('#sw-mux canvas').first(), 600), 1, 'the picture holds');
      await page.locator('#sw-freeze').click(); await moves(page.locator('#sw-mux canvas').first(), 4, 'and goes on');
      assert.deepStrictEqual(errors, []);
      await page.close();
    }
    console.log('silkworm: the pages hold in the browser');
  } finally { await stop(); }
})().catch((e) => { console.error(e); process.exit(1); });
