'use strict';
// Drives the ending on R-Type's front page in Chromium: the ending file's own code, run by the page
// on the ending part's listing bytes (lib/c64-machine.js, lib/c64-screen.js), from ending_start
// through the crawl of text and the music's fade to the wait for space. The text is checked on the
// canvas in white. The whole ending wide; the still and its start narrow. No errors at either width.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 380]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      watchErrors(page, base, errors);
      await page.goto(`${base}/c64/r-type/index.html`, { waitUntil: 'load' });
      await page.locator('#rt-end').scrollIntoViewIfNeeded();
      const stat = () => page.locator('#rt-end-stat').textContent();
      // the machine runs only while the canvas is on screen
      const until = async (f, ms, what) => {
        for (let t = 0; t < ms; t += 200) {
          await page.locator('#rt-end-cv').scrollIntoViewIfNeeded();
          if (await f()) return;
          await page.waitForTimeout(200);
        }
        assert.fail(`${what}, at width ${width}: "${await stat()}"`);
      };
      // the share of the canvas's pixels in the C64's white, the text
      const white = () => page.locator('#rt-end-cv').evaluate((cv) => {
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if ((d[i] << 16 | d[i + 1] << 8 | d[i + 2]) === 0xFFFFFF) n++;
        return n / (d.length / 4);
      });
      await until(async () => !(await page.locator('#rt-end-play').isDisabled()), 20000, 'the ending loads');
      await until(async () => (await white()) > 0.01, 4000, 'the still shows the thanks in white');

      await page.click('#rt-end-play');
      await until(async () => (await stat()).startsWith('The text crawls up'), 6000, 'the ending starts');
      if (width > 1000) {
        await until(async () => (await stat()).startsWith('The text has gone'), 45000, 'the text goes off the top about 32 seconds in');
        assert((await white()) === 0, `no text is left when the fade starts, at width ${width}`);
        await until(async () => (await stat()).startsWith('The music is silent'), 12000, 'the music is silent about 39 seconds in');
        await until(async () => (await page.textContent('#rt-end-play')) === '▶ Play it again', 6000, 'the run stops at the wait for space');
      }

      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log("OK - front page: R-Type's ending, the crawl, the fade and the wait for space wide, its start narrow");
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
