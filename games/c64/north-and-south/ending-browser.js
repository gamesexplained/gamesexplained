'use strict';
// Drives the ending on North & South's front page in Chromium: the ending's own code, run by the
// page on the resident's and the ending's listings (lib/c64-machine.js, lib/c64-screen.js), from
// ending_main through the winner's screen and the loser's to its return. The winner's yellow sky
// is checked on the canvas, there and then gone. Both screens wide, with the Union winning;
// the still and the Confederacy's start narrow. No errors at either width.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 380]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      watchErrors(page, base, errors);
      await page.goto(`${base}/c64/north-and-south/index.html`, { waitUntil: 'load' });
      await page.locator('#ns-end').scrollIntoViewIfNeeded();
      const stat = () => page.locator('#ns-end-stat').textContent();
      // the machine runs only while the canvas is on screen
      const until = async (f, ms, what) => {
        for (let t = 0; t < ms; t += 200) {
          await page.locator('#ns-end-cv').scrollIntoViewIfNeeded();
          if (await f()) return;
          await page.waitForTimeout(200);
        }
        assert.fail(`${what}, at width ${width}: "${await stat()}"`);
      };
      // the share of the canvas's pixels in one of the C64's colours
      const share = (rgb) => page.locator('#ns-end-cv').evaluate((cv, rgb) => {
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if ((d[i] << 16 | d[i + 1] << 8 | d[i + 2]) === rgb) n++;
        return n / (d.length / 4);
      }, rgb);
      const YELLOW = 0xEDF171;
      await until(async () => !(await page.locator('#ns-end-union').isDisabled()), 20000, 'the ending loads');
      await until(async () => (await share(YELLOW)) > 0.1, 4000, "the still shows the winner's yellow sky");

      if (width > 1000) {
        await page.click('#ns-end-union');
        await until(async () => (await stat()).startsWith('The Union has won'), 6000, "the winner's screen starts");
        await until(async () => (await stat()).startsWith('The Confederacy has lost'), 25000, "the loser's screen follows in about 19 seconds");
        await until(async () => (await share(YELLOW)) < 0.01, 4000, "the winner's yellow sky has gone");
        await until(async () => (await stat()).startsWith('Both screens shown'), 25000, 'the ending returns about 37 seconds in');
        assert.strictEqual(await page.textContent('#ns-end-union'), '▶ The Union wins again');
      } else {
        await page.click('#ns-end-confed');
        await until(async () => (await stat()).startsWith('The Confederacy has won'), 6000, "the Confederacy's winning screen starts");
      }

      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log("OK - front page: North & South's ending, the winner's screen and the loser's wide, the still and the Confederacy's start narrow");
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
