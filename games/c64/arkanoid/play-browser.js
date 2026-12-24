'use strict';
// Drives the Play tab in Chromium: the title comes up, a click goes to the menu, J and P change the
// control there, a tap of Space starts the game, the Vaus follows the mouse and the arrow keys, a
// click launches the ball, Pause stops the clock and starts it, and the list of rounds goes to round
// 7 and to Doh. Wide, and on a phone (the title, the menu by its keys in the list, a finger on the
// picture). No errors. The page runs on its own clock (pageClock), which moves only when the check
// lets it: by this machine's clock a slow one holds a key for many more frames than were asked for,
// and the ball, which launches itself, is lost before the Vaus has been moved.
const assert = require('assert');
const { start, watchErrors, pageClock } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const phone of [false, true]) {
      const context = await browser.newContext(phone ? { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 1000 } });
      const page = await context.newPage(), errors = watchErrors(page, base), at = phone ? ' on a phone' : '';
      const clock = await pageClock(page);
      await page.goto(`${base}/c64/arkanoid/play.html`, { waitUntil: 'load' });
      await page.locator('#pl-over button').waitFor();
      await clock.hold();
      await page.locator('#pl-over button').click();
      const byte = name => page.evaluate(n => ArkanoidPlay.rt.M[ArkanoidNames[n]], name);
      const stage = () => page.evaluate(() => ArkanoidPlay.rt.stage);
      const shown = () => page.evaluate(() => ArkanoidPlay.rt.shown);
      // up to 90 seconds of the page's time, looked at every frame or so
      const until = async (f, what) => { if (!(await clock.until(f, 90000, null, 20))) assert.fail(what + at); };
      const frames = async n => { const from = await shown(); await until(async () => await shown() >= from + n, n + ' frames pass'); };
      const picture = () => page.locator('#pl-cv').evaluate(cv => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2]) | 0; return h; });
      // the picture on the page: its box, and the x of a place in it
      const box = () => page.locator('#pl-screen').boundingBox();
      const press = async f => { await page.locator('#pl-screen').scrollIntoViewIfNeeded(); const b = await box(); const x = b.x + b.width * f, y = b.y + b.height / 2; if (phone) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); };

      await until(async () => await byte('drum_mode') === 0xFF, 'the title comes up with its drums');
      await frames(30);
      await press(0.5);
      await until(async () => await stage() === 'menu', 'a click ends the title');
      await frames(20);
      assert.strictEqual(await byte('input_device'), 3, 'the paddles are the game\'s own first choice');
      if (phone) await page.locator('[data-key="KeyJ"]').tap(); else await page.keyboard.press('KeyJ');
      await until(async () => await byte('input_device') === 1, 'J is the joystick');
      if (phone) await page.locator('[data-key="KeyP"]').tap(); else await page.keyboard.press('KeyP');
      await until(async () => await byte('input_device') === 3, 'P the paddles');
      if (phone) await press(0.5); else { await page.locator('#pl-screen').focus(); await page.keyboard.press('Space'); }
      await until(async () => await stage() !== 'menu', 'fire starts the game');
      await until(async () => await stage() === 'play', 'and round 1 comes up');

      if (!phone) {
        const b = await box(), over = f => page.mouse.move(b.x + b.width * f, b.y + b.height / 2);
        await over(0.2); await frames(30);
        const left = await byte('vaus_x');
        assert.ok(Math.abs(left - (0.2 * 384 - 20)) < 5, 'the Vaus is under the mouse: ' + left);
        await over(0.5); await frames(30);
        assert.ok(Math.abs(await byte('vaus_x') - (0.5 * 384 - 20)) < 5, 'and follows it');
        await page.locator('#pl-screen').focus();
        const from = await byte('vaus_x');
        await page.keyboard.down('ArrowLeft'); await frames(12); await page.keyboard.up('ArrowLeft');
        assert.ok(await byte('vaus_x') < from - 20, 'the left arrow moves it left');
        await page.keyboard.down('ArrowRight'); await frames(16); await page.keyboard.up('ArrowRight');
        assert.ok(await byte('vaus_x') > from - 20, 'and the right arrow back');
      }
      if (await byte('ball_held')) await press(0.5);
      await until(async () => await byte('ball_held') === 0, 'fire launches the ball');
      const a = await picture(); await frames(10);
      assert.notStrictEqual(await picture(), a, 'and it moves');

      const pause = page.locator('[data-act="pause"]');
      await pause.click();
      const still = await shown();
      await clock.run(500);
      assert.strictEqual(await shown(), still, 'Pause stops the clock');
      await pause.click();
      await frames(10);

      await page.locator('#pl-round').selectOption('7');
      await until(async () => await byte('round_p1') === 6 && await stage() === 'play', 'the list goes to round 7');
      if (!phone) {
        await page.locator('#pl-round').selectOption('33');
        await until(async () => await byte('round_p1') === 32 && await stage() === 'play', 'and to Doh');
        await page.locator('#pl-round').selectOption('1');
        await until(async () => await byte('round_p1') === 0 && await stage() === 'play', 'and back to the first');
      }
      assert.strictEqual(await page.locator('#pl-over').isHidden(), true, 'the port never stopped' + at);
      assert.deepStrictEqual(errors, [], 'errors' + at);
      await context.close();
    }
    console.log('OK - Play: the title, the menu, a game by mouse and keys, paused, and other rounds, wide and on a phone');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
