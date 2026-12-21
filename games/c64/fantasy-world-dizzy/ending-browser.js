'use strict';
// Drives Daisy's rescue on Fantasy World Dizzy's front page in Chromium: the game's own code, run by
// the page on the listing's bytes (lib/c64-machine.js, lib/c64-screen.js), with the KERNAL bytes the
// hearts are placed from carried on the page. The still and the run end with the screen full of
// red hearts, checked on the canvas. The whole rescue wide; the still and its start narrow. No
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
      await page.goto(`${base}/c64/fantasy-world-dizzy/index.html`, { waitUntil: 'load' });
      await page.locator('#fwd-end').scrollIntoViewIfNeeded();
      const stat = () => page.locator('#fwd-end-stat').textContent();
      // the machine runs only while the canvas is on screen
      const until = async (f, ms, what) => {
        if (!(await clock.until(f, ms, page.locator('#fwd-end-cv')))) assert.fail(`${what}, at width ${width}: "${await stat()}"`);
      };
      // the share of the canvas's pixels in the C64's red ($813338), the hearts
      const red = () => page.locator('#fwd-end-cv').evaluate((cv) => {
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if ((d[i] << 16 | d[i + 1] << 8 | d[i + 2]) === 0x813338) n++;
        return n / (d.length / 4);
      });
      // the page's files load in real time, before its clock is held
      await page.locator('#fwd-end-play:not([disabled])').waitFor({ timeout: 30000 })
        .catch(() => assert.fail(`the rescue loads, at width ${width}`));
      await clock.hold();
      assert.strictEqual(await stat(), 'The 256 hearts');
      await until(async () => (await red()) > 0.05, 4000, 'the still shows the hearts');

      await page.click('#fwd-end-play');
      await until(async () => (await stat()).startsWith('Dizzy walks'), 6000, 'the rescue starts');
      if (width > 1000) {
        // the page lists every step it has shown, in order (data-seen)
        const seen = async () => ((await page.locator('#fwd-end-stat').getAttribute('data-seen')) || '').split(' ').filter(Boolean).map(Number);
        const reached = async (n) => (await seen()).some((s) => s >= n);
        await until(() => reached(1), 6000, 'Daisy thanks Dizzy about 1 second in');
        await until(() => reached(2), 8000, 'the hearts start about 4 seconds in');
        await until(async () => (await stat()) === 'Hearts: 256 of 256' || (await reached(3)), 12000, 'all 256 hearts are stamped about 5 seconds later');
        assert((await red()) > 0.05, `the hearts fill the screen, at width ${width}`);
        await until(() => reached(3), 6000, 'Daisy runs home');
        await until(async () => (await page.textContent('#fwd-end-play')) === '▶ Play it again', 16000, 'the run stops back in the prison');
        const steps = await seen();
        assert.deepStrictEqual(steps, [0, 1, 2, 3, 4], `every step is shown, in order, at width ${width}`);
      }

      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log("OK - front page: Fantasy World Dizzy's rescue, Daisy's thanks and the 256 hearts wide, the still and its start narrow");
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
