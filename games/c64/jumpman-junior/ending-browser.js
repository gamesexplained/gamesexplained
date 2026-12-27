'use strict';
// Drives the ending on Jumpman Junior's Levels tab in Chromium: the game's own code, run by the page
// on the listing's bytes (lib/c64-machine.js, lib/c64-screen.js), from its cold start sent from the
// title to the ending, through WELL DONE, the tune and the colours running down the letters, to the
// next turn. The letters are checked on the canvas: lit, and in colours that change. Wide and
// narrow, with no errors.
// The run is watched on the page's own clock (pageClock), so a slow machine sees the same frames.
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
      await page.goto(`${base}/c64/jumpman-junior/levels.html`, { waitUntil: 'load' });
      await page.locator('#jj-end').scrollIntoViewIfNeeded();
      const stat = () => page.locator('#jj-end-stat').textContent();
      // the page's sections lay themselves out as they near the screen, which can move the canvas
      // off it, and the machine runs only while it is on it
      const until = async (f, ms, what) => {
        if (!(await clock.until(f, ms, page.locator('#jj-end-cv')))) assert.fail(`${what}, at width ${width}`);
      };
      // the share of the canvas's pixels that are not black, and a fingerprint of their colours
      const look = () => page.locator('#jj-end-cv').evaluate((cv) => {
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let lit = 0, sum = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] | d[i + 1] | d[i + 2]) { lit++; sum = (sum * 31 + d[i] + d[i + 1] * 7 + d[i + 2] * 13 + i) % 1000003; }
        return { lit: lit / (d.length / 4), sum };
      });
      // the page's files load in real time, before its clock is held
      await page.locator('#jj-end-play:not([disabled])').waitFor({ timeout: 20000 })
        .catch(() => assert.fail(`the ending loads, at width ${width}`));
      await clock.hold();
      // the still is drawn on a later animation frame, and only while the canvas is on the screen
      await until(async () => (await look()).lit > 0.08, 4000, 'the still shows the letters lit');

      await page.click('#jj-end-play');
      await until(async () => (await stat()).startsWith('WELL DONE'), 6000, 'the letters are drawn');
      await until(async () => (await stat()).startsWith('The ending tune'), 6000, 'the tune starts after 128 frames');
      const a = await look();
      await clock.run(500);
      const b = await look();
      assert(a.lit > 0.08 && b.lit > 0.08, `the letters are lit, at width ${width}`);
      assert.notStrictEqual(a.sum, b.sum, `the colours move, at width ${width}`);
      await until(async () => (await stat()).startsWith('The tune is over'), 16000, 'the tune ends');
      await until(async () => (await stat()).startsWith('Then the next turn'), 6000, 'the ending hands over to the next turn');

      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log('OK - Levels: the ending, WELL DONE from the first frame to the next turn, wide and narrow');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
