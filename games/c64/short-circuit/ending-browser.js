'use strict';
// Drives the ending on Short Circuit's How it works page in Chromium: the game's own code, run by the page
// on the listing's bytes (lib/c64-machine.js, lib/c64-screen.js). The page plays part two out of
// sight to its end, then shows the ending: the van, the decoy, the helicopter and THE END. The
// van's brown is checked on the canvas. The whole ending wide; the still and its start narrow. No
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
      await page.goto(`${base}/c64/short-circuit/how-it-works.html`, { waitUntil: 'load' });
      await page.locator('#sc-end').scrollIntoViewIfNeeded();
      const stat = () => page.locator('#sc-end-stat').textContent();
      // the machine runs only while the canvas is on screen
      const until = async (f, ms, what) => {
        if (!(await clock.until(f, ms, page.locator('#sc-end-cv')))) assert.fail(`${what}, at width ${width}: "${await stat()}"`);
      };
      // the share of the canvas's pixels in the C64's brown ($553800), the van
      const brown = () => page.locator('#sc-end-cv').evaluate((cv) => {
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if ((d[i] << 16 | d[i + 1] << 8 | d[i + 2]) === 0x553800) n++;
        return n / (d.length / 4);
      });
      // the page's files load in real time, before its clock is held
      await page.locator('#sc-end-play:not([disabled])').waitFor({ timeout: 30000 })
        .catch(() => assert.fail(`the ending loads, at width ${width}`));
      await clock.hold();
      assert.strictEqual(await stat(), 'The helicopter fires at the decoy');
      await until(async () => (await brown()) > 0.003, 4000, 'the still shows the van');

      await page.click('#sc-end-play');
      await until(async () => (await stat()).startsWith('No. 5 reaches the end'), 6000, 'the ending starts');
      if (width > 1000) {
        // the page lists every step it has shown, in order (data-seen): the helicopter's step
        // lasts under half a second, too short to be sure of catching by looking at the text
        const seen = async () => ((await page.locator('#sc-end-stat').getAttribute('data-seen')) || '').split(',').filter(Boolean).map(Number);
        const reached = async (n) => (await seen()).some((s) => s >= n);
        await until(() => reached(1), 8000, 'the field and the van are drawn about 2 seconds in');
        await until(() => reached(2), 12000, 'the decoy walks out about 8 seconds in');
        await until(() => reached(3), 8000, 'the helicopter flies in about 11 seconds in');
        await until(async () => (await stat()).startsWith('THE END'), 12000, 'THE END is printed about 16 seconds in');
        await until(async () => (await page.textContent('#sc-end-play')) === '▶ Play it again', 6000, 'the run stops before the high-score table');
        assert((await brown()) > 0.003, `the van is still there at the end, at width ${width}`);
        const steps = await seen();
        assert(steps.every((s, i) => i === 0 || s > steps[i - 1]), `the steps come in order, at width ${width}: ${steps}`);
        for (const n of [1, 2, 3, 4, 5]) assert(steps.includes(n), `step ${n} is shown, at width ${width}: ${steps}`);
      }

      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log("OK - How it works: Short Circuit's ending, the van, the decoy and the helicopter wide, the still and its start narrow");
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
