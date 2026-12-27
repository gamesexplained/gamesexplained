'use strict';
// Drives the ending on Ikari Warriors' Gameplay tab in Chromium: the game's own code, run by the
// page on the listing's bytes (lib/c64-machine.js, lib/c64-screen.js), from a one-player game
// started 1,805 rows along the road, with the stick held up and fire pressed, up the red carpet
// to the ending's figure and the message. Each scene is checked on the canvas: the carpet's red
// and the ground's grey, then the figure's green. Wide and narrow, with no errors.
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
      await page.goto(`${base}/c64/ikari-warriors/gameplay.html`, { waitUntil: 'load' });
      await page.locator('#ik-end').scrollIntoViewIfNeeded();
      const stat = () => page.locator('#ik-end-stat').textContent();
      // the page's sections lay themselves out as they near the screen, which can move the canvas
      // off it, and the machine runs only while it is on it
      const until = async (f, ms, what) => {
        if (!(await clock.until(f, ms, page.locator('#ik-end-cv')))) assert.fail(`${what}, at width ${width}`);
      };
      // the shares of the canvas's pixels in the C64's red ($813338, the carpet), mid grey
      // ($7B7B7B, the ground) and green ($56AC4D, the figure)
      const look = () => page.locator('#ik-end-cv').evaluate((cv) => {
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let red = 0, grey = 0, green = 0;
        for (let i = 0; i < d.length; i += 4) {
          const c = d[i] << 16 | d[i + 1] << 8 | d[i + 2];
          if (c === 0x813338) red++; else if (c === 0x7B7B7B) grey++; else if (c === 0x56AC4D) green++;
        }
        const n = d.length / 4;
        return { red: red / n, grey: grey / n, green: green / n };
      });
      // the page's files load in real time, before its clock is held
      await page.locator('#ik-end-play:not([disabled])').waitFor({ timeout: 30000 })
        .catch(() => assert.fail(`the game reaches the last stretch of the road, at width ${width}`));
      await clock.hold();
      assert(/last stretch of the road/.test(await stat()), `the still is the last stretch, at width ${width}`);
      // the button is ready as the still is handed to the screen, a frame or two before it is drawn
      await until(async () => { const first = await look(); return first.red > 0.05 && first.grey > 0.05; }, 4000, 'the carpet and the ground are drawn');

      await page.click('#ik-end-play');
      await until(async () => (await stat()).startsWith('The ending\'s figure'), 12000, 'the script puts up the ending\'s figure');
      await until(async () => (await look()).green > 0.01, 8000, 'the figure is drawn in green');
      await until(async () => (await stat()).startsWith('The end of the road'), 8000, 'the road runs out');
      await until(async () => (await stat()).startsWith('About ten seconds on'), 12000, 'the message has been up for six seconds');
      assert.strictEqual((await page.locator('#ik-end-play').textContent()).trim(), '▶ Walk it again', `the run stops, at width ${width}`);

      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log('OK - Gameplay: the walk up the last stretch of the road to the ending, wide and narrow');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
