'use strict';
// The Overview, How it works, Discoveries, Map and Graphics tabs in Chromium: every widget used from
// its first state and its result read back against the rule it shows, the moving pictures seen to
// move, no page errors, and no page wider than a phone's screen.
//   node games/spectrum/dun-darach/pages-browser.js   (after python3 kit/scripts/build.py)
const assert = require('assert/strict'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { start, watchErrors } = require(path.join(ROOT, 'kit/scripts/play_browser.js'));

// How many different pictures a canvas shows over ms milliseconds, sampled inside the page.
const looks = (loc, ms = 900) => loc.evaluate((c, ms) => new Promise(done => {
  const x = c.getContext('2d'), seen = new Set(), t0 = performance.now();
  (function look() {
    const d = x.getImageData(0, 0, c.width, c.height).data; let s = 0;
    for (let i = 0; i < d.length; i += 4) s = (s * 31 + d[i] + d[i + 1] * 7 + d[i + 2] * 13) >>> 0;
    seen.add(s);
    if (performance.now() - t0 < ms) setTimeout(look, 30); else done(seen.size);
  })();
}), ms);
// Whether a canvas has any pixel of the colour [r, g, b].
const has = (loc, rgb) => loc.evaluate((c, rgb) => {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  for (let i = 0; i < d.length; i += 4) if (d[i] === rgb[0] && d[i + 1] === rgb[1] && d[i + 2] === rgb[2]) return true;
  return false;
}, rgb);

async function check(browser, base) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }), page = await ctx.newPage(), errors = [];
  watchErrors(page, base, errors);
  const url = `${base}/spectrum/dun-darach/`;
  const text = async (sel) => (await page.locator(sel).textContent()).trim();

  // How it works: the cast, the five beeps, the trade table and the bank's interest.
  await page.goto(url + 'how-it-works.html');
  await page.waitForFunction(() => document.querySelectorAll('#hw-cast canvas').length === 12);
  assert.equal(await page.locator('#hw-snd button').count(), 5);
  assert.match(await text('#hw-snd button:nth-child(1)'), /600 Hz/);
  assert.match(await text('#hw-snd button:nth-child(2)'), /1,153 Hz/);
  assert.equal(await page.locator('#hw-trade tr.hw-gain').count(), 5, 'five things a buyer pays more for');
  assert.match(await text('#hw-bank-out'), /12,345 becomes 12,468/);
  await page.locator('#hw-bal').fill('99');
  await page.locator('#hw-bal').dispatchEvent('input');
  assert.match(await text('#hw-bank-out'), /99 becomes 99\b.*Below 100/);

  // Discoveries: the dice's returns after a throw of 5 and 5, and 2 and 2; the nameless things; the sign.
  await page.goto(url + 'discoveries.html');
  await page.waitForFunction(() => document.querySelectorAll('#dc-things figure').length === 9);
  const face = (id, n) => page.locator(`#${id} button`).nth(n - 1).click();
  await face('dc-a', 5); await face('dc-b', 5);
  assert.match(await text('#dc-out'), /Bet a returns \+12\.5 %/);
  await face('dc-a', 2); await face('dc-b', 2);
  assert.match(await text('#dc-out'), /Bet b returns \+7\.8 %/);
  assert.equal(await page.locator('#dc-things figure.dc-nameless').count(), 3);
  assert.equal(await page.locator('#dc-left canvas').count(), 2);

  // The Map: King Street's room from the address, and a room picked from the list.
  await page.goto(url + 'levels.html?room=21');
  await page.waitForFunction(() => /Room 21/.test(document.querySelector('#mp-out').textContent));
  assert.match(await text('#mp-out'), /number 1/);
  await page.selectOption('#mp-room', '57');
  assert.match(await text('#mp-out'), /forbidden!/);
  await page.selectOption('#mp-room', '84');
  assert.match(await text('#mp-out'), /the end! .*ta from gg!/);

  // Graphics: the walk moves on its own, stands still on Stand, and the rat has no mask; the
  // torch flickers by night and is out by day; every thing and piece drawn; the loading picture.
  await page.goto(url + 'graphics.html');
  await page.waitForFunction(() => document.querySelectorAll('#gx-things figure').length >= 31 && document.querySelectorAll('#gx-masks figure').length === 8);
  await page.locator('#gx-cv').scrollIntoViewIfNeeded();
  assert(await looks(page.locator('#gx-cv')) > 2, 'Cuchulainn walks');
  await page.locator('#gx-how button', { hasText: 'Stand' }).click();
  assert.equal(await looks(page.locator('#gx-cv'), 400), 1, 'standing still');
  assert.match(await text('#gx-read'), /picture 16 · mask 38/);
  await page.locator('#gx-who button', { hasText: 'The rat' }).click();
  assert.match(await text('#gx-read'), /picture 54 · mask 57/);
  await page.locator('#gx-who button', { hasText: 'A woman' }).click();
  assert.match(await text('#gx-read'), /skar, kara, keli, mhor, pita/);
  await page.locator('#gx-tc').scrollIntoViewIfNeeded();
  assert(await looks(page.locator('#gx-tc')) > 1, 'the flame flickers by night');
  assert(await has(page.locator('#gx-tc'), [0xd7, 0, 0]), 'a red flame');
  await page.locator('#gx-time button', { hasText: 'Day' }).click();
  assert(!(await has(page.locator('#gx-tc'), [0xd7, 0, 0])), 'no flame by day');
  assert.equal(await page.locator('#gx-things figure.gx-none').count(), 1, 'sprite 101, drawn with no thing');
  assert(await page.locator('#gx-scenery figure').count() >= 50);
  assert(await has(page.locator('#gx-load'), [0, 0xd7, 0]), 'the green title');

  // The Overview, and every tab at a phone's width.
  for (const file of ['index', 'how-it-works', 'discoveries', 'levels', 'graphics']) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(url + file + '.html');
    await page.waitForTimeout(200);
    assert(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), file + ' is wider than a phone');
  }
  assert.deepEqual(errors, []);
  await ctx.close();
  console.log('PASS: cast, beeps, trades, bank; dice returns, nameless things, the sign; map rooms 21, 57, 84; walks, masks, torch, things, pieces, loading picture; phone widths; no page errors.');
}

module.exports = { check };
if (require.main === module) {
  (async () => { const s = await start(process.argv.slice(2)); try { await check(s.browser, s.base); } finally { await s.stop(); } })()
    .catch(e => { console.error(e); process.exit(1); });
}
