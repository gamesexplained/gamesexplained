'use strict';
// Drives the victory on Beach-Head's Gameplay tab in Chromium: the game's own code, run by the page
// on the listing's bytes (lib/c64-machine.js, lib/c64-screen.js), from the final battle with one
// target left through the tenth hit, the fortress blowing apart and the white flag, timed on the
// machine's time-of-day clock, to the end of the game. Each scene is checked on the canvas: the
// battle's sky, the flag's white. Wide and narrow, with no errors.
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
      await page.goto(`${base}/c64/beach-head/gameplay.html`, { waitUntil: 'load' });
      await page.locator('#bh-win').scrollIntoViewIfNeeded();
      const stat = () => page.locator('#bh-win-stat').textContent();
      // the page's sections lay themselves out as they near the screen, which can move the canvas
      // off it, and the machine runs only while it is on it
      const until = async (f, ms, what) => {
        if (!(await clock.until(f, ms, page.locator('#bh-win-cv')))) assert.fail(`${what}, at width ${width}`);
      };
      // the share of the canvas's pixels in the C64's cyan ($75CEC8, the sky) and white
      const look = () => page.locator('#bh-win-cv').evaluate((cv) => {
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let sky = 0, white = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i] === 0x75 && d[i + 1] === 0xCE && d[i + 2] === 0xC8) sky++;
          if (d[i] === 0xFF && d[i + 1] === 0xFF && d[i + 2] === 0xFF) white++;
        }
        return { sky: sky / (d.length / 4), white };
      });
      // the page's files load in real time, before its clock is held
      await page.locator('#bh-win-play:not([disabled])').waitFor({ timeout: 20000 })
        .catch(() => assert.fail(`the battle loads, at width ${width}`));
      await clock.hold();
      assert(/last of the ten targets/.test(await stat()), `the still is the final battle, at width ${width}`);
      // the still is drawn on a later animation frame, and only while the canvas is on the screen
      await until(async () => (await look()).sky > 0.2, 4000, 'the battle\'s sky is drawn');

      await page.click('#bh-win-play');
      await until(async () => (await stat()).startsWith('The fortress blows apart'), 6000, 'the tenth hit blows the fortress apart');
      await until(async () => (await stat()).startsWith('A white flag'), 12000, 'the debris lands and the flag goes up');
      await until(async () => (await look()).white > 20, 3000, 'the white flag is drawn on the canvas');
      await until(async () => (await stat()).startsWith('The game is over'), 20000, 'the clock runs out and the game ends');

      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log('OK - Gameplay: the victory, from the last target to the white flag and the end, wide and narrow');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
