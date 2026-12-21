'use strict';
// Drives the ending on Fist II's Solution tab in Chromium: the game's own code, run by the page on
// the listing's bytes (lib/c64-machine.js, lib/c64-screen.js). The still and the end of the run
// show room 122, the jungle under a light blue sky, checked on the canvas. The whole run wide; the
// still and its start narrow. No errors at either width. The run is watched on the page's own clock
// (pageClock), frame by frame, so a slow machine sees the same frames as a fast one.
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
      await page.goto(`${base}/c64/fist-ii-the-legend-continues/solution.html`, { waitUntil: 'load' });
      await page.locator('#f2-end').scrollIntoViewIfNeeded();
      const stat = () => page.locator('#f2-end-stat').textContent();
      // the machine runs only while the canvas is on screen
      const cv = page.locator('#f2-end-cv');
      const until = async (f, ms, what) => {
        if (!(await clock.until(f, ms, cv))) assert.fail(`${what}, at width ${width}: "${await stat()}"`);
      };
      // the share of the canvas's pixels in the C64's light blue ($706DEB), the jungle's sky
      const sky = () => page.locator('#f2-end-cv').evaluate((cv) => {
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if ((d[i] << 16 | d[i + 1] << 8 | d[i + 2]) === 0x706DEB) n++;
        return n / (d.length / 4);
      });
      // the listings load in real time, before the page's clock is held
      await page.locator('#f2-end-play:not([disabled])').waitFor({ timeout: 30000 });
      await clock.hold();
      assert.strictEqual(await stat(), 'Room 122: the jungle, and the volcano in the distance');
      await until(async () => (await sky()) > 0.3, 4000, 'the still shows the jungle');

      // Room 63 is on the screen for 114 frames, about 2 seconds of the page's time, and the clock
      // stops every 50 ms of it, so the check looks at the room many times. The page lists every
      // step it has shown, in order (data-seen)
      const seen = async () => ((await page.locator('#f2-end-stat').getAttribute('data-seen')) || '').split(' ').filter(Boolean).map(Number);
      await page.click('#f2-end-play');
      await until(async () => (await seen()).includes(0), 6000, 'the run starts in room 63');
      await until(async () => (await stat()).startsWith('Room 63') && (await sky()) < 0.05, 4000, 'room 63, with no sky, is on the canvas');
      if (width > 1000) {
        const reached = async (n) => (await seen()).some((s) => s >= n);
        await until(() => reached(1), 8000, 'the hero drops through the hole about a second in');
        await until(() => reached(2), 8000, 'room 122 is drawn a moment later');
        await until(async () => (await sky()) > 0.3, 4000, 'the jungle is on the canvas');
        await until(async () => (await page.textContent('#f2-end-play')) === '▶ Play it again', 20000, 'the run stops about 9 seconds later');
        assert.deepStrictEqual(await seen(), [0, 1, 2], `every step is shown, in order, at width ${width}`);
      }

      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log("OK - Solution tab: Fist II's ending, the fall out of the volcano and the jungle, wide; the still and its start narrow");
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
