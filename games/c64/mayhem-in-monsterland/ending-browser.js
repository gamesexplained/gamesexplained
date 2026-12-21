'use strict';
// Drives the ending on Mayhem in Monsterland's How it works tab in Chromium: the game's own code, run
// by the page on the engine's listing with the ending's loaded over it (lib/c64-machine.js,
// lib/c64-screen.js), from the engine's hand-over through the eight pages of credits to "the end".
// The still is the first page; Play starts from the hand-over, Next page runs on to each page in
// turn and then to the end, where the big green dinosaur is checked on the canvas. Wide, and the
// still and the first page narrow, with no errors.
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
      await page.goto(`${base}/c64/mayhem-in-monsterland/how-it-works.html`, { waitUntil: 'load' });
      await page.locator('#mim-end').scrollIntoViewIfNeeded();
      const stat = () => page.locator('#mim-end-stat').textContent();
      // the page's sections lay themselves out as they near the screen, which can move the canvas
      // off it, and the machine runs only while it is on it
      const until = async (f, ms, what) => {
        if (!(await clock.until(f, ms, page.locator('#mim-end-cv')))) assert.fail(`${what}, at width ${width}: "${await stat()}"`);
      };
      const says = (re) => async () => re.test(await stat());
      // the share of the canvas's pixels that are not black, and of those in the C64's green
      // ($56AC4D, the dinosaur at the end)
      const look = () => page.locator('#mim-end-cv').evaluate((cv) => {
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let lit = 0, green = 0;
        for (let i = 0; i < d.length; i += 4) {
          const c = d[i] << 16 | d[i + 1] << 8 | d[i + 2];
          if (c) lit++;
          if (c === 0x56AC4D) green++;
        }
        const n = d.length / 4;
        return { lit: lit / n, green: green / n };
      });
      // the page's files load in real time, before its clock is held
      await page.locator('#mim-end-play:not([disabled])').waitFor({ timeout: 30000 })
        .catch(() => assert.fail(`the ending loads, at width ${width}`));
      await clock.hold();
      assert(/^Page 1 of 8: programming by john rowlands/.test(await stat()), `the still is the first page, at width ${width}`);
      await until(async () => (await look()).lit > 0.3, 4000, 'the still draws the strips');

      await page.click('#mim-end-play');
      await until(says(/^The two strips/), 4000, 'Play starts from the hand-over');
      await page.click('#mim-end-next');
      await until(says(/^Page 1 of 8/), 15000, 'Next page reaches the first page');

      if (width === 1100) {
        for (let k = 2; k <= 8; k++) {
          await until(async () => !(await page.locator('#mim-end-next').isDisabled()), 15000, `Next page is ready on page ${k - 1}`);
          await page.click('#mim-end-next');
          await until(says(new RegExp(`^Page ${k} of 8`)), 15000, `Next page reaches page ${k}`);
        }
        assert(/congratulations!! game complete/.test(await stat()), 'the eighth page is congratulations');
        assert.strictEqual(await page.locator('#mim-end-next').textContent(), '⏭ On to the end');
        await until(async () => !(await page.locator('#mim-end-next').isDisabled()), 15000, 'Next page is ready on page 8');
        await page.click('#mim-end-next');
        await until(says(/^The last lines scroll away/), 15000, 'the last lines scroll away');
        await until(says(/^"the end"/), 15000, 'the end, about 370 frames after the last lines go');
        await clock.run(1500);
        const end = await look();
        assert(end.green > 0.01, `the green dinosaur is drawn (${end.green.toFixed(4)})`);
        assert(await page.locator('#mim-end-next').isDisabled(), 'Next page is off at the end');
        await until(async () => (await page.locator('#mim-end-play').textContent()) === '▶ Play it again', 20000, 'the run stops 600 frames after the end');
      }

      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log('OK - How it works: the ending, from the hand-over through the eight pages to "the end", wide and narrow');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
