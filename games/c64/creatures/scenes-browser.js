'use strict';
// Drives the scenes of How it works (the scenery and the weapons) and Discoveries (the rescue and the
// hidden prizes) in Chromium, wide and narrow, with no errors: each of the four places scrolls and
// shows its slow strips, the weapons fly and grade C shows in the text, the rescue counts to 6 and
// to 30, and one flame frees the hidden prizes, as shooting the stone does.
// The scenes are watched on the page's own clock (pageClock), so a slow machine sees the same frames.
const assert = require('assert');
const { start, watchErrors, pageClock } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 380]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [], say = (id) => page.locator(id).textContent();
      watchErrors(page, base, errors);
      const clock = await pageClock(page);
      const until = async (cv, f, ms, what) => {
        if (!(await clock.until(f, ms, page.locator(cv)))) assert.fail(`${what}, at width ${width}`);
      };
      // a canvas's picture, as a string to compare, and its count of pixels brighter than the dimmed ones
      const look = (id) => page.locator(id).evaluate((cv) => {
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let sum = 0, seen = 0;
        for (let i = 0; i < d.length; i += 4) { const v = d[i] + 2 * d[i + 1] + 3 * d[i + 2]; sum = (sum * 31 + v) >>> 0; if (Math.max(d[i], d[i + 1], d[i + 2]) > 62) seen++; }
        return { sum, seen: seen / (d.length / 4) };
      });
      const moves = async (id, what) => { const was = (await look(id)).sum; await until(id, async () => (await look(id)).sum !== was, 3000, what); };

      await page.goto(`${base}/c64/creatures/how-it-works.html`, { waitUntil: 'load' });
      await page.locator('#sc-where button').nth(3).waitFor({ timeout: 20000 });
      await page.locator('#wp-list button').nth(7).waitFor({ timeout: 20000 });
      await clock.hold();
      for (let i = 0; i < 4; i++) {
        await page.locator('#sc-where button').nth(i).click();
        await moves('#sc-cv', `place ${i} scrolls`);
        await moves('#sc-tile', `place ${i}'s pattern slides`);
      }
      await page.click('#sc-slow');
      const still = (await look('#sc-tile')).sum;
      await moves('#sc-cv', 'the castle scrolls with the distance off');
      assert.strictEqual((await look('#sc-tile')).sum, still, 'the pattern stops with the distance off');
      for (let i = 0; i < 8; i++) {
        await page.locator('#wp-list button').nth(i).click();
        await moves('#wp-cv', `weapon ${i} flies`);
      }
      await page.locator('#wp-grades button').nth(2).click();
      assert.match(await say('#wp-say'), /^Scatter Ball\..*3 points of damage/);

      await page.goto(`${base}/c64/creatures/discoveries.html`, { waitUntil: 'load' });
      await page.locator('#rs-pick button').nth(1).waitFor({ timeout: 20000 });
      await page.waitForFunction(() => document.querySelector('#hp-say').textContent);
      await clock.hold();
      for (const [i, end] of [[0, 'Six potion creatures'], [1, 'Thirty potion creatures']]) {
        await page.locator('#rs-pick button').nth(i).click();
        await until('#rs-cv', async () => (await say('#rs-say')).startsWith(end), 9000, end);
      }
      await page.click('#hp-flame');
      await until('#hp-cv', async () => (await say('#hp-say')).startsWith('The stone is gone'), 6000, 'one flame frees the prizes');
      await page.click('#hp-again');
      await page.click('#hp-throw');
      await until('#hp-cv', async () => (await say('#hp-say')).startsWith('The stone is gone'), 20000, 'the shots free the prizes');
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert(wide <= 0, `the page is ${wide} pixels too wide at ${width}`);
      assert.deepStrictEqual(errors, []);
      await page.close();
    }
    console.log('OK - the scenery, the weapons, the rescue and the hidden prizes, wide and narrow');
  } finally { await stop(); }
})().catch((e) => { console.error(e); process.exit(1); });
