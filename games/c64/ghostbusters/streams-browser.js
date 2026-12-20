'use strict';
// Drives the crossing-the-streams widget on Ghostbusters' Gameplay tab in Chromium: the bust drawn
// from the game's memory, the streams moving, a man dragged towards the other until he stops inside
// the limit, the crossed streams, the two men slimed and YOU CROSSED THE STREAMS in the panel, and
// Start again; and on Discoveries, the men side by side facing the same way, until a step to the right
// turns the left man round and the streams cross. Wide and narrow, with no errors.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 380]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      watchErrors(page, base, errors);
      await page.goto(`${base}/c64/ghostbusters/gameplay.html`, { waitUntil: 'load' });
      const cv = page.locator('#st'), kv = () => page.locator('#st-kv').textContent();
      // the passes run only while the canvas is on the screen, and the sections lay themselves out
      // as they near it, which can move the canvas
      const until = async (f, ms, what) => {
        for (let t = 0; t < ms; t += 200) {
          await cv.scrollIntoViewIfNeeded();
          if (await f()) return;
          await page.waitForTimeout(200);
        }
        assert.fail(`${what}, at width ${width}`);
      };
      const pixels = () => cv.evaluate(c => Array.from(c.getContext('2d').getImageData(0, 0, c.width, c.height).data));
      // how many pixels differ between two looks, over the whole picture or over the panel's
      // message row (screen row 22, lines 212-219 of the 384 x 272 picture)
      const differ = (a, b, y0 = 0, y1 = 272) => {
        let n = 0;
        for (let i = y0 * 384 * 4; i < y1 * 384 * 4; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++;
        return n;
      };
      await until(async () => /facing each other: safe/.test(await kv()), 20000, 'the widget starts with the men facing each other');
      const a = await pixels();
      await page.waitForTimeout(300);
      const b = await pixels();
      const moved = differ(a, b);
      assert(moved > 50, `the streams and the Slimer move (${moved} pixels changed), at width ${width}`);
      assert.strictEqual(differ(a, b, 212, 220), 0, `the panel stands still before the crossing, at width ${width}`);

      // man 1 stands with his centre at about (157, 185) of the 384 x 272 picture; drag him right
      await cv.scrollIntoViewIfNeeded();
      const box = await cv.boundingBox(), sx = box.width / 384, sy = box.height / 272;
      await page.mouse.move(box.x + 157 * sx, box.y + 185 * sy);
      await page.mouse.down();
      for (let x = 157; x <= 205; x += 4) await page.mouse.move(box.x + x * sx, box.y + 185 * sy);
      await page.mouse.up();
      await until(async () => /the streams cross/.test(await kv()), 5000, 'the streams cross when he stops');
      await until(async () => /slimed/.test(await kv()), 5000, 'both men are slimed');
      let last = await pixels();
      await until(async () => { const now = await pixels(), n = differ(last, now, 212, 220); last = now; return n > 20; }, 8000, 'the message scrolls along the panel');

      await page.click('#st-again');
      await until(async () => /facing each other: safe/.test(await kv()), 3000, 'Start again puts the men back');

      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    // Discoveries: the men side by side, facing the same way; a step right turns the left man round
    for (const width of [1100, 380]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      watchErrors(page, base, errors);
      await page.goto(`${base}/c64/ghostbusters/discoveries.html`, { waitUntil: 'load' });
      const cv = page.locator('#sd'), kv = () => page.locator('#sd-kv').textContent();
      const until = async (f, ms, what) => {
        for (let t = 0; t < ms; t += 200) {
          await cv.scrollIntoViewIfNeeded();
          if (await f()) return;
          await page.waitForTimeout(200);
        }
        assert.fail(`Discoveries: ${what}, at width ${width}`);
      };
      await until(async () => /facing the same way: no test/.test(await kv()), 20000, 'the men start side by side, facing the same way');
      await page.waitForTimeout(1500);
      assert(/facing the same way: no test/.test(await kv()), `Discoveries: the streams stay uncrossed, at width ${width}`);
      await cv.focus();
      await page.keyboard.press('ArrowRight');
      await until(async () => /the streams cross/.test(await kv()), 5000, 'a step right turns the left man round and the streams cross');
      assert.deepStrictEqual(errors, [], `Discoveries: console errors at width ${width}`);
      await page.close();
    }
    console.log('OK - Discoveries: the men side by side, and a step that crosses the streams, wide and narrow');
    console.log('OK - Gameplay: crossing the streams, from the men facing each other to the message and Start again, wide and narrow');
  } finally {
    await stop();
  }
})();
