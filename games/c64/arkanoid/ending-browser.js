'use strict';
// Drives the ending on Arkanoid's How it works tab in Chromium: the game's own code, run by the page
// on the listing's bytes (lib/c64-machine.js, lib/c64-screen.js), from Doh with one hit left
// through the dissolve to the title picture, which waits for fire, then the story's last page and
// GAME OVER. The line under the canvas says how long the last page will stay, which the game counts
// from when the picture appeared; fire pressed at once leaves it up for seconds. Each screen is
// checked on the canvas. Wide and narrow, with no errors.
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
      await page.goto(`${base}/c64/arkanoid/how-it-works.html`, { waitUntil: 'load' });
      await page.locator('#ak-end').scrollIntoViewIfNeeded();
      const stat = () => page.locator('#ak-end-stat').textContent();
      // the page's sections lay themselves out as they near the screen, which can move the canvas
      // off it, and the machine runs only while it is on it
      const until = async (f, ms, what) => {
        if (!(await clock.until(f, ms, page.locator('#ak-end-cv')))) assert.fail(`${what}, at width ${width}`);
      };
      // the share of the canvas's pixels that are lit
      const lit = () => page.locator('#ak-end-cv').evaluate((cv) => {
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 120) n++;
        return n / (d.length / 4);
      });
      // the page's files load in real time, before its clock is held
      await page.locator('#ak-end-play:not([disabled])').waitFor({ timeout: 20000 })
        .catch(() => assert.fail(`the ending loads, at width ${width}`));
      await clock.hold();
      assert(/Doh/.test(await stat()), `the still shows Doh, at width ${width}`);
      // the still is drawn on a later animation frame, and only while the canvas is on the screen
      await until(async () => (await lit()) > 0.1, 4000, 'Doh is drawn on the canvas');
      assert(await page.locator('#ak-end-fire').isDisabled(), 'no fire before the title picture');

      await page.click('#ak-end-play');
      await until(async () => !(await page.locator('#ak-end-fire').isDisabled()), 20000, 'the title picture waits for fire');
      assert(/the last page (stays \d\.\d seconds|flashes past)/.test(await stat()), `the line says how long the last page will stay, at width ${width}`);
      await until(async () => (await lit()) > 0.3, 3000, 'the title picture is drawn on the canvas');

      await page.click('#ak-end-fire');
      await until(async () => /^(The story's last page|Game over)/.test(await stat()), 3000, 'fire prints the last page');
      await until(async () => (await stat()).startsWith('Game over'), 10000, 'the game is over after the last page');
      const m = /stayed (\d+\.\d) seconds/.exec(await stat());
      assert(m && +m[1] > 0.5, `fire pressed at once leaves the last page up (${await stat()}), at width ${width}`);
      assert(await page.locator('#ak-end-fire').isDisabled(), 'no fire after the game is over');

      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log('OK - How it works: the ending, from Doh to the last page and GAME OVER, wide and narrow');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
