'use strict';
// Drives the Discoveries tab's held joystick in Chromium: a game that takes four heads, skipping from
// opponent to opponent, and one that loses the first fight, on the page's own clock. Wide and narrow,
// with no errors.
const assert = require('assert');
const { start, watchErrors, pageClock } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 380]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      watchErrors(page, base, errors);
      const clock = await pageClock(page);
      await page.goto(`${base}/c64/barbarian/discoveries.html`, { waitUntil: 'load' });
      await page.locator('#bb-hold').scrollIntoViewIfNeeded();
      await page.locator('#bb-hold-play:not([disabled])').waitFor({ timeout: 20000 })
        .catch(() => assert.fail(`the game loads, at width ${width}`));
      const stat = () => page.textContent('#bb-hold-stat'), cv = page.locator('#bb-hold-cv');
      const until = async (text, ms) => {
        if (!(await clock.until(async () => (await stat()).startsWith(text), ms, cv))) assert.fail(`waited for "${text}", at width ${width}: "${await stat()}"`);
      };
      assert.strictEqual(await page.locator('#bb-hold-fate i').count(), 256);
      assert.strictEqual(await page.locator('#bb-hold-fate i.on').count(), 5, 'the game from place 6 meets five opponents');
      await clock.hold();
      await page.click('#bb-hold-play');
      await until('The first opponent walks on', 2000);
      await until('The first opponent loses his head', 12000);
      for (const nth of ['second', 'third', 'fourth', 'fifth']) {
        await page.click('#bb-hold-next');
        await until(`The ${nth} opponent`, 20000);
      }
      await page.click('#bb-hold-next');
      await until('The fifth opponent wins. Heads taken: 4.', 20000);
      await page.locator('#bb-hold-count').evaluate((e) => { e.value = 2; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
      assert.strictEqual(await page.locator('#bb-hold-fate i.on').count(), 1);
      await until('The first opponent walks on', 2000);
      await page.click('#bb-hold-next');
      await until('The first opponent wins. This is one of the five', 20000);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert(over <= 0, `the page is ${over} pixels too wide at width ${width}`);
      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log('OK - Discoveries: back and fire held takes four heads and loses to the fifth, or loses the first fight, wide and narrow');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
