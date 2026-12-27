'use strict';
// Drives the ending on Wonder Boy in Monster Land's front page in Chromium: the game's own code,
// run by the page on the three listings' bytes (lib/c64-machine.js, lib/c64-screen.js). The still
// and the end of the run show the castle picture, whose brown hills ($553800) are in no other
// screen of the run, checked on the canvas. The whole run wide; the still and its start narrow.
// No errors at either width.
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
      await page.goto(`${base}/c64/wonder-boy-in-monster-land/index.html`, { waitUntil: 'load' });
      await page.locator('#wb-end').scrollIntoViewIfNeeded();
      const stat = () => page.locator('#wb-end-stat').textContent();
      // the machine runs only while the canvas is on screen
      const until = async (f, ms, what) => {
        if (!(await clock.until(f, ms, page.locator('#wb-end-cv')))) assert.fail(`${what}, at width ${width}: "${await stat()}"`);
      };
      const hills = () => page.locator('#wb-end-cv').evaluate((cv) => {
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if ((d[i] << 16 | d[i + 1] << 8 | d[i + 2]) === 0x553800) n++;
        return n / (d.length / 4);
      });
      // three listings to fetch and about 1,900 frames to run before the still
      // the page's files load in real time, before its clock is held
      await page.locator('#wb-end-play:not([disabled])').waitFor({ timeout: 60000 })
        .catch(() => assert.fail(`the ending loads, at width ${width}`));
      await clock.hold();
      assert.strictEqual(await stat(), 'The flying saucer over the castle');
      await until(async () => (await hills()) > 0.04, 4000, 'the still shows the castle picture');

      await page.click('#wb-end-play');
      await until(async () => (await stat()).startsWith('The dragon waits'), 6000, 'the run starts in the dragon\'s room');
      await until(async () => (await hills()) < 0.01, 2000, 'the dragon\'s room, with no hills, is on the canvas');
      if (width > 1000) {
        // the page lists every step it has shown, in order (data-seen); the run takes about 26 seconds
        const seen = async () => ((await page.locator('#wb-end-stat').getAttribute('data-seen')) || '').split(' ').filter(Boolean).map(Number);
        const reached = async (n) => (await seen()).some((s) => s >= n);
        await until(() => reached(1), 8000, 'the dragon turns into the Meka Dragon about a second in');
        await until(() => reached(2), 15000, 'the Meka Dragon is beaten about 7 seconds later');
        await until(() => reached(3), 8000, 'the castle picture follows about 3 seconds later');
        await until(async () => (await hills()) > 0.04, 4000, 'the castle picture is on the canvas');
        await until(() => reached(5), 15000, 'the gold is counted after the two messages, about 7 seconds later');
        await until(async () => (await page.textContent('#wb-end-play')) === '▶ Play it again', 20000, 'the run stops at the title about 7 seconds later');
        assert.deepStrictEqual(await seen(), [0, 1, 2, 3, 4, 5, 6, 7], `every step is shown, in order, at width ${width}`);
      }

      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log("OK - front page: Wonder Boy in Monster Land's ending, the Meka Dragon, the saucer over the castle and the gold counted, wide; the still and its start narrow");
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
