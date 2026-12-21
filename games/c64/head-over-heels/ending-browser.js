'use strict';
// Drives the ending on Head over Heels' Gameplay tab in Chromium: the game's own code, run by the
// page on the listing's bytes (lib/c64-machine.js, lib/c64-screen.js). The page starts a new game
// with all five crowns and sends Head into the victory room on Freedom; the still shows the first
// ball fired. The room's yellow is checked on the canvas. Wide: the count runs down from 64 and the
// first ball is fired about 8 seconds in, starting it again. Narrow: the still and the start. No
// errors at either width.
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
      await page.goto(`${base}/c64/head-over-heels/gameplay.html`, { waitUntil: 'load' });
      await page.locator('#hoh-end').scrollIntoViewIfNeeded();
      const stat = () => page.locator('#hoh-end-stat').textContent();
      // the machine runs only while the canvas is on screen
      const until = async (f, ms, what) => {
        if (!(await clock.until(f, ms, page.locator('#hoh-end-cv')))) assert.fail(`${what}, at width ${width}: "${await stat()}"`);
      };
      // the share of the canvas's pixels in the C64's yellow ($EDF171), the room
      const yellow = () => page.locator('#hoh-end-cv').evaluate((cv) => {
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if ((d[i] << 16 | d[i + 1] << 8 | d[i + 2]) === 0xEDF171) n++;
        return n / (d.length / 4);
      });
      const count = async () => { const m = /count (\d+)/.exec(await stat()); return m ? +m[1] : -1; };
      // the page's files load in real time, before its clock is held
      await page.locator('#hoh-end-play:not([disabled])').waitFor({ timeout: 30000 })
        .catch(() => assert.fail(`the ending loads, at width ${width}`));
      await clock.hold();
      assert.strictEqual(await stat(), 'The first ball is fired, and the count starts again from 96');
      await until(async () => (await yellow()) > 0.1, 4000, 'the still shows the yellow room');

      await page.click('#hoh-end-play');
      await until(async () => / · balls fired 0 of 6$/.test(await stat()), 6000, 'the count runs from the start');
      if (width > 1000) {
        const c0 = await count();
        assert(c0 > 40 && c0 <= 64, `the count starts near 64, at width ${width}: ${c0}`);
        await until(async () => (await count()) < c0 - 5, 6000, 'the count runs down');
        await until(async () => / balls fired 1 of 6$/.test(await stat()), 15000, 'the first ball is fired about 8 seconds in');
        const c1 = await count();
        assert(c1 > 80 && c1 <= 96, `the count starts again from 96, at width ${width}: ${c1}`);
        assert((await yellow()) > 0.1, `the room is still there, at width ${width}`);
      }

      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log("OK - Gameplay: Head over Heels' victory room, the count and the first ball wide, the still and its start narrow");
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
