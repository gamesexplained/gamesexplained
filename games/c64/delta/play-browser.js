'use strict';
// Drives the Play tab in Chromium with real keys: the title runs and its picture moves, F1 and the F5
// in the list of keys change the game's options, a tap of Space shorter than a frame starts a game,
// the arrows fly the ship, Space fires, P pauses, Space goes on, and T gives the game up. Wide, and
// on a phone (the title and its keys). Watched in the game's frames, not in seconds, so a slow
// machine passes too. No errors.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const phone of [false, true]) {
      const context = await browser.newContext(phone ? { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 1000 } });
      const page = await context.newPage(), errors = watchErrors(page, base), at = phone ? ' on a phone' : '';
      await page.goto(`${base}/c64/delta/play.html`, { waitUntil: 'load' });
      await page.locator('#pl-over button').click();
      // a byte of the game's memory, by the port's name for it
      const byte = name => page.evaluate(n => DeltaPlay.rt.M[DeltaVars[n]], name);
      const until = async (f, what) => {
        for (let i = 0; i < 900; i++) { if (await f()) return; await page.waitForTimeout(100); }
        assert.fail(what + at);
      };
      const frames = n => page.evaluate(() => DeltaPlay.rt.shown).then(from => until(async () => await page.evaluate(() => DeltaPlay.rt.shown) >= from + n, n + ' frames pass'));
      const picture = () => page.locator('#pl-cv').evaluate(cv => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2]) | 0; return h; });
      await frames(100);
      const a = await picture(); await frames(20);
      assert.notStrictEqual(await picture(), a, 'the title moves' + at);

      const f1 = page.locator('[data-key="F1"]'), f5 = page.locator('[data-key="F5"]');
      if (phone) await f1.tap(); else await page.keyboard.press('F1');
      await until(async () => await byte('TWO_PLAYERS') === 1, 'F1 sets two players');
      await frames(10);
      if (phone) await f1.tap(); else await f1.click();
      await until(async () => await byte('TWO_PLAYERS') === 0, 'and one again');
      await frames(10);
      if (phone) await f5.tap(); else await f5.click();
      await until(async () => await byte('EFFECTS') === 0, 'F5 in the list sets the music');

      if (!phone) {
        await frames(10);
        await page.locator('#pl-screen').focus();
        await page.keyboard.press('Space');                    // a tap, down and up at once
        await until(async () => await byte('IN_STAGE') === 1, 'a tap of Space starts a game');
        await until(async () => await byte('STAGE_START') === 0 && await byte('SHIP_HIT') === 0, 'the first stage begins');
        const x = await byte('X');
        await page.keyboard.down('ArrowRight');
        await until(async () => await byte('X') > x + 8, 'the right arrow flies the ship');
        await page.keyboard.up('ArrowRight');
        await page.keyboard.down('Space');
        await until(async () => await page.evaluate(() => [1, 2, 3].some(i => DeltaPlay.rt.M[DeltaVars.LASER_ON + i])), 'Space fires');
        await page.keyboard.up('Space');
        await frames(10);
        await page.keyboard.press('KeyP');
        await until(async () => await byte('PAUSED') === 1, 'P pauses');
        await frames(10);
        await page.keyboard.press('Space');
        await until(async () => await byte('PAUSED') === 0, 'fire goes on');
        await frames(10);
        await page.keyboard.press('KeyP');
        await until(async () => await byte('PAUSED') === 1, 'P pauses again');
        await frames(10);
        await page.keyboard.press('KeyT');
        await until(async () => await byte('IN_STAGE') === 0, 'T gives the game up');
      }
      assert.strictEqual(await page.locator('#pl-over').isHidden(), true, 'the port never stopped' + at);
      assert.deepStrictEqual(errors, [], 'errors' + at);
      await context.close();
    }
    console.log('OK - Play: the title, its options, a game, the pause and giving up, wide and on a phone');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
