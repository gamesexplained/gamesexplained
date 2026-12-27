'use strict';
// Drives the ending on Aliens' Gameplay tab in Chromium: the game's own code, run by the page on the
// engine's and the Queen stage's bytes (lib/c64-machine.js, lib/c64-screen.js), from the drop
// through the airlock to Bishop's picture, the hypersleep text and The End, with "Skip to the next
// picture" stepping through them. Each picture is checked on the canvas: the bitmap screens are
// mostly lit, and the airlock's fight screen has the loader's yellow. Wide and narrow, with no
// errors.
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
      await page.goto(`${base}/c64/aliens/gameplay.html`, { waitUntil: 'load' });
      await page.locator('#al-end').scrollIntoViewIfNeeded();
      const stat = () => page.locator('#al-end-stat').textContent();
      // the page's sections lay themselves out as they near the screen, which can move the canvas
      // off it, and the machine runs only while it is on it
      const until = async (f, ms, what) => {
        if (!(await clock.until(f, ms, page.locator('#al-end-cv')))) assert.fail(`${what}, at width ${width}`);
      };
      // the share of the canvas's pixels that are lit, and that are the C64's yellow ($EDF171)
      const look = () => page.locator('#al-end-cv').evaluate((cv) => {
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let lit = 0, yellow = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i] + d[i + 1] + d[i + 2] > 120) lit++;
          if (d[i] === 0xED && d[i + 1] === 0xF1 && d[i + 2] === 0x71) yellow++;
        }
        return { lit: lit / (d.length / 4), yellow: yellow / (d.length / 4) };
      });
      // the page's files load in real time, before its clock is held
      await page.locator('#al-end-play:not([disabled])').waitFor({ timeout: 20000 })
        .catch(() => assert.fail(`the ending loads, at width ${width}`));
      await clock.hold();
      // the still is drawn on a later animation frame, and only while the canvas is on the screen
      await until(async () => (await look()).yellow > 0.02, 4000, 'the fight screen shows the loader\'s yellow');

      await page.click('#al-end-play');
      await until(async () => (await stat()).startsWith('Tune 2'), 5000, 'the Queen drops and tune 2 starts');
      for (const [want, lit] of [['Bishop', 0.3], ['The hypersleep text', 0.3], ['The End', 0.05]]) {
        await page.click('#al-end-next');
        await until(async () => (await stat()).startsWith(want), 5000, `the next picture is ${want}`);
        await until(async () => (await look()).lit > lit, 3000, `${want} is drawn on the canvas`);
      }
      assert(await page.locator('#al-end-next').isDisabled(), 'no picture after The End');

      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log('OK - Gameplay: the ending, from the airlock to The End, wide and narrow');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
