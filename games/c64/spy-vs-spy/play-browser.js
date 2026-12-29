'use strict';
// Drives the Play tab in Chromium with real keys: the options screen comes up and shows its four
// lines' values, the arrows change the level and the players, a tap of Space starts a game, the
// white spy walks, the black spy walks to the second player's keys, P and Pause pause the game and
// go on, S turns the music off, taps move the open Trapulator's arrow and take a bomb, and O goes
// back to the options. Wide, and on a phone (the options and the start of a game by the thumb joystick's keys). Watched in the
// game's frames, not in seconds, so a slow machine passes too. No errors.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const phone of [false, true]) {
      const context = await browser.newContext(phone ? { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 1000 } });
      const page = await context.newPage(), errors = watchErrors(page, base), at = phone ? ' on a phone' : '';
      await page.goto(`${base}/c64/spy-vs-spy/play.html`, { waitUntil: 'load' });
      await page.locator('#pl-over button').click();
      const byte = (name, x = 0) => page.evaluate(([n, i]) => SpyPlay.rt.M[SpyPort.V[n] + i], [name, x]);
      const until = async (f, what) => {
        for (let i = 0; i < 900; i++) { if (await f()) return; await page.waitForTimeout(100); }
        assert.fail(what + at);
      };
      const shown = () => page.evaluate(() => SpyPlay.rt.shown);
      const frames = async n => { const from = await shown(); await until(async () => await shown() >= from + n, n + ' frames pass'); };
      const picture = () => page.locator('#pl-cv').evaluate(cv => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2]) | 0; return h; });
      const press = async (key, f, what) => { await page.keyboard.press(key); await until(f, what); await frames(20); };
      // the options have been stepped through once, and the cursor is back on the first
      await until(async () => await byte('irq_mode') === 1 && await page.evaluate(() => SpyPlay.rt.M[4] === 0 && SpyPlay.rt.M[0x0F] === 0), 'the options screen comes up');
      await frames(40);
      assert.strictEqual(await page.locator('[data-act="pause"]').isDisabled(), true, 'nothing to pause on the options screen');
      await press('ArrowDown', async () => await page.evaluate(() => SpyPlay.rt.M[0x0F] === 1), 'the down arrow moves to the level');
      await press('ArrowRight', async () => await byte('opt_level') === 2, 'the right arrow makes it level 2');
      await press('ArrowUp', async () => await page.evaluate(() => SpyPlay.rt.M[0x0F] === 0), 'the up arrow goes back');
      await press('ArrowRight', async () => await byte('opt_players') === 2, 'the right arrow makes it two players');

      await page.keyboard.press('Space');                      // a tap, down and up at once
      await until(async () => await byte('irq_mode') === 2, 'a tap of Space starts a game');
      assert.strictEqual(await byte('level'), 1, 'on level 2');
      await frames(60);
      const x = await byte('across'), before = await picture();
      await page.keyboard.down('ArrowLeft'); await until(async () => await byte('across') !== x, 'the left arrow walks the white spy'); await page.keyboard.up('ArrowLeft');
      const y = await byte('across', 1);
      await page.keyboard.down('KeyL'); await until(async () => await byte('across', 1) !== y, 'L walks the black spy'); await page.keyboard.up('KeyL');
      await frames(5);
      assert.notStrictEqual(await picture(), before, 'the picture changes');
      if (!phone) {
        await page.keyboard.press('KeyP');
        await until(async () => await byte('clock_on') === 0, 'P pauses, and the clocks stop');
        await until(async () => await page.locator('[data-act="pause"]').getAttribute('aria-pressed') === 'true', 'and Pause shows it');
        await frames(30);
        await page.locator('[data-act="pause"]').click();
        await until(async () => await byte('clock_on') === 1, 'Pause goes on');
        await frames(20);
        await page.keyboard.press('KeyS');
        await until(async () => await page.locator('[data-act="music"]').getAttribute('aria-pressed') === 'false', 'S turns the music off');
        await frames(20);
        // the two spies apart, and the white one's Trapulator: fire twice, standing still
        await page.evaluate(() => { SpyPlay.rt.M[SpyPort.V.trapulator] = 0; });
        await until(async () => { await page.keyboard.press('Space'); await frames(12); return await byte('trapulator') >= 0x80 || await byte('host') !== 0xFF; }, 'fire twice, standing still, opens the Trapulator');
        // each tap, down and up at once, moves the open Trapulator's arrow one place, and a tap of fire takes the trap
        await page.evaluate(() => { SpyPlay.rt.M[SpyPort.V.trapulator] = 0x80; });
        await until(async () => await byte('trapulator') === 0x82, 'the Trapulator waits for the stick');
        const arrow = () => page.evaluate(() => [SpyPlay.rt.M[0x200], SpyPlay.rt.M[0x202]].join());
        for (const [key, to] of [['ArrowRight', '1,0'], ['ArrowRight', '2,0'], ['ArrowLeft', '1,0'], ['ArrowDown', '1,1'], ['ArrowUp', '1,0'], ['ArrowLeft', '0,0']]) {
          await page.keyboard.press(key); await until(async () => await arrow() === to, 'a tap of ' + key + ' moves the arrow'); await frames(30);
          assert.strictEqual(await arrow(), to, 'a tap of ' + key + ' moves the arrow one place only');
        }
        await page.keyboard.press('Space');
        await until(async () => await byte('held') === 4, 'a tap of Space takes the bomb');
        await page.keyboard.press('KeyO');
      } else await page.locator('[data-act="options"]').click();
      await until(async () => await byte('irq_mode') === 1, 'back to the options');
      assert.strictEqual(await page.locator('#pl-over').isHidden(), true, 'the port never stopped' + at);
      assert.deepStrictEqual(errors, [], 'errors' + at);
      await context.close();
    }
    console.log('OK - Play: the options, a game for two walked, paused, silenced and left, wide and on a phone');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
