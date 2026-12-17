'use strict';
// Drives the ending on Commando's front page in Chromium: the game's own code, run by the page on the
// listing's bytes (lib/c64-machine.js, lib/c64-screen.js), from a game started in the third area at
// the top of its map, through Super Joe's walk into the fortress, the fires and the message, to the
// next area's start. The fires' red is checked on the canvas. The whole ending wide; the still and
// its start narrow. No errors at either width.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 380]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      watchErrors(page, base, errors);
      await page.goto(`${base}/c64/commando/index.html`, { waitUntil: 'load' });
      await page.locator('#cm-end').scrollIntoViewIfNeeded();
      const stat = () => page.locator('#cm-end-stat').textContent();
      // the machine runs only while the canvas is on screen
      const until = async (f, ms, what) => {
        for (let t = 0; t < ms; t += 200) {
          await page.locator('#cm-end-cv').scrollIntoViewIfNeeded();
          if (await f()) return;
          await page.waitForTimeout(200);
        }
        assert.fail(`${what}, at width ${width}: "${await stat()}"`);
      };
      // the share of the canvas's pixels in the C64's red ($813338), the fires
      const red = () => page.locator('#cm-end-cv').evaluate((cv) => {
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if ((d[i] << 16 | d[i + 1] << 8 | d[i + 2]) === 0x813338) n++;
        return n / (d.length / 4);
      });
      await until(async () => !(await page.locator('#cm-end-play').isDisabled()), 30000, 'the ending loads');
      await until(async () => (await red()) > 0.002, 4000, 'the still shows the fires');

      await page.click('#cm-end-play');
      await until(async () => (await stat()).startsWith('Super Joe walks in'), 6000, 'the ending starts');
      if (width > 1000) {
        await until(async () => (await stat()).startsWith('The fortress burns'), 8000, 'the fires start about 2 seconds in');
        await until(async () => (await red()) > 0.002, 4000, 'the fires show');
        await until(async () => (await stat()).startsWith('CONGRATULATIONS'), 10000, 'the message comes about 5 seconds later');
        await until(async () => (await stat()).startsWith('Next: the first area'), 12000, 'the next area starts about 7 seconds later');
        assert.strictEqual(await page.textContent('#cm-end-play'), '▶ Play it again');
      }

      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log("OK - front page: Commando's ending, the walk in, the fires and the message wide, the still and its start narrow");
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
