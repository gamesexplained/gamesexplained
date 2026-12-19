'use strict';
// Drives the ending on Ghosts'n Goblins' Gameplay tab in Chromium: the game's own code, run by the
// page on the listing's bytes (lib/c64-machine.js, lib/c64-screen.js), from its entry with the
// fourth level marked complete, through the knight's walk to the princess, to the hand-back. The
// words at the top are checked on the canvas in yellow. Wide and narrow, with no errors.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 380]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      watchErrors(page, base, errors);
      await page.goto(`${base}/c64/ghosts-n-goblins/gameplay.html`, { waitUntil: 'load' });
      await page.locator('#gng-end').scrollIntoViewIfNeeded();
      const stat = () => page.locator('#gng-end-stat').textContent();
      // the page's sections lay themselves out as they near the screen, which can move the canvas
      // off it, and the machine runs only while it is on it
      const until = async (f, ms, what) => {
        for (let t = 0; t < ms; t += 200) {
          await page.locator('#gng-end-cv').scrollIntoViewIfNeeded();
          if (await f()) return;
          await page.waitForTimeout(200);
        }
        assert.fail(`${what}, at width ${width}: "${await stat()}"`);
      };
      // the share of the canvas's pixels in the C64's yellow ($EDF171), the words at the top
      const yellow = () => page.locator('#gng-end-cv').evaluate((cv) => {
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if ((d[i] << 16 | d[i + 1] << 8 | d[i + 2]) === 0xEDF171) n++;
        return n / (d.length / 4);
      });
      await until(async () => !(await page.locator('#gng-end-play').isDisabled()), 20000, 'the ending loads');
      await until(async () => (await yellow()) > 0.005, 4000, 'the still shows WELL DONE in yellow');

      await page.click('#gng-end-play');
      await until(async () => (await stat()).startsWith('The knight walks'), 6000, 'the ending starts');
      await until(async () => (await stat()).startsWith('He has reached her'), 10000, 'the knight reaches the princess in about four and a half seconds');
      await until(async () => (await page.textContent('#gng-end-play')) === '▶ Play it again', 4000, 'the run stops before the first level');
      assert((await yellow()) > 0.005, `the words are still up at the end, at width ${width}`);

      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log("OK - Gameplay: the ending, the knight's walk to the princess, wide and narrow");
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
