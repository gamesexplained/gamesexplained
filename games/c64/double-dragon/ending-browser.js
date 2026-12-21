'use strict';
// Drives the ending on Double Dragon's Levels tab in Chromium: the game's own code, run by the page
// on the shared part's and ED's bytes (lib/c64-machine.js, lib/c64-screen.js), from ED's entry
// through the woman's walk to the embrace, where the game waits for fire. The room is checked on
// the canvas (the floor's red), and the line under it says when she has arrived. Wide and narrow,
// with no errors.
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
      await page.goto(`${base}/c64/double-dragon/levels.html`, { waitUntil: 'load' });
      await page.locator('#dd-end').scrollIntoViewIfNeeded();
      const stat = () => page.locator('#dd-end-stat').textContent();
      // the page's sections lay themselves out as they near the screen, which can move the canvas
      // off it, and the machine runs only while it is on it
      const until = async (f, ms, what) => {
        if (!(await clock.until(f, ms, page.locator('#dd-end-cv')))) assert.fail(`${what}, at width ${width}`);
      };
      // the share of the canvas's pixels in the C64's red ($813338), the room's floor
      const red = () => page.locator('#dd-end-cv').evaluate((cv) => {
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] === 0x81 && d[i + 1] === 0x33 && d[i + 2] === 0x38) n++;
        return n / (d.length / 4);
      });
      // the page's files load in real time, before its clock is held
      await page.locator('#dd-end-play:not([disabled])').waitFor({ timeout: 20000 })
        .catch(() => assert.fail(`the ending loads, at width ${width}`));
      await clock.hold();
      // the still is drawn on a later animation frame, and only while the canvas is on the screen
      await until(async () => (await red()) > 0.2, 4000, 'the room\'s floor is drawn');

      await page.click('#dd-end-play');
      await until(async () => (await stat()).startsWith('She has reached him'), 15000, 'the woman reaches the fighter');
      await until(async () => /Play it again/.test(await page.textContent('#dd-end-play')), 6000, 'the ending stops at the embrace');

      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log('OK - Levels: the ending, from the walk to the embrace, wide and narrow');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
