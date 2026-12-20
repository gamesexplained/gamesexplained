'use strict';
// Drives the crossing-the-streams widget on Ghostbusters' Gameplay tab in Chromium: the bust drawn
// from the game's memory, the streams moving, a man dragged towards the other until he stops inside
// the limit, the crossed streams, the two men slimed and YOU CROSSED THE STREAMS in the panel, and
// Start again; and on Discoveries, the men side by side facing the same way, until a step to the right
// turns the left man round and the streams cross. Wide and narrow, with no errors.
const assert = require('assert');
const { start, watchErrors, pictures } = require('../../../kit/scripts/play_browser.js');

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
      const PANEL = [212, 220];   // the panel's message row: screen row 22, lines 212-219 of the 384 x 272 picture
      await until(async () => /facing each other: safe/.test(await kv()), 20000, 'the widget starts with the men facing each other');
      // Every pass draws a different picture (test_streams.js), so the pictures it shows in a second
      // count the passes it ran: about 50. Two looks would not do: the Slimer goes back along its own
      // path, so two looks a second apart can show the same picture while everything moves.
      let shown = 0;
      for (let i = 0; i < 10 && shown < 10; i++) { await cv.scrollIntoViewIfNeeded(); shown = await pictures(cv, 1000); }
      assert(shown >= 10, `the streams and the Slimer move (${shown} different pictures in a second, the last of 10 tries), at width ${width}`);
      assert.strictEqual(await pictures(cv, 500, PANEL), 1, `the panel stands still before the crossing, at width ${width}`);

      // man 1 stands with his centre at about (157, 185) of the 384 x 272 picture; drag him right
      await cv.scrollIntoViewIfNeeded();
      const box = await cv.boundingBox(), sx = box.width / 384, sy = box.height / 272;
      await page.mouse.move(box.x + 157 * sx, box.y + 185 * sy);
      await page.mouse.down();
      for (let x = 157; x <= 205; x += 4) await page.mouse.move(box.x + x * sx, box.y + 185 * sy);
      await page.mouse.up();
      await until(async () => /the streams cross/.test(await kv()), 5000, 'the streams cross when he stops');
      await until(async () => /slimed/.test(await kv()), 5000, 'both men are slimed');
      await until(async () => await pictures(cv, 500, PANEL) > 1, 8000, 'the message scrolls along the panel');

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
