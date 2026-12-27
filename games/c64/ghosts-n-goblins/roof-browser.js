'use strict';
// Drives the first two sections of Ghosts'n Goblins' Discoveries tab in Chromium: the game's own
// code playing the fourth level from a recorded joystick, through the hit that takes the knight
// through the roof, to the title screen's credits; and the two name entry screens drawn from the
// listing's bytes. Wide and narrow, with no errors.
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
      await page.goto(`${base}/c64/ghosts-n-goblins/discoveries.html`, { waitUntil: 'load' });
      await page.locator('#gng-roof').scrollIntoViewIfNeeded();
      const stat = () => page.locator('#gng-roof-stat').textContent();
      const until = async (text, ms) => {
        if (!(await clock.until(async () => (await stat()).startsWith(text), ms, page.locator('#gng-roof-cv')))) assert.fail(`waited for "${text}", at width ${width}: "${await stat()}"`);
      };
      // the page's files load in real time, before its clock is held
      await page.locator('#gng-roof-play:not([disabled])').waitFor({ timeout: 20000 })
        .catch(() => assert.fail(`the run loads, at width ${width}`));
      for (const id of ['ggNameMap', 'ggNameGame']) {
        const lit = await page.locator('#' + id).evaluate((cv) => {
          const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
          let n = 0;
          for (let i = 0; i < d.length; i += 4) if (d[i]) n++;
          return n;
        });
        assert(lit > 3000, `${id} shows its text, at width ${width}: ${lit} lit pixels`);
      }
      await clock.hold();
      await page.click('#gng-roof-play');
      await until('Up the ladder', 4000);
      await until('The ball hits him', 12000);
      await until('Above the roof, among', 8000);
      await until('He walks and jumps', 14000);
      await until('He stands on the credits', 14000);
      assert.strictEqual(await page.textContent('#gng-roof-play'), '▶ Watch it again');
      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log('OK - Discoveries: through the roof of level 4 to the credits, and the two name entry screens, wide and narrow');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
