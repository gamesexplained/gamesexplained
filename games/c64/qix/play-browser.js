'use strict';
// Drives the Play tab in Chromium with real keys: the title comes up, Space opens the menu, the arrows
// move its bar, a tap of Space shorter than a frame starts a game on the level picked, the arrows
// move the marker, Space held draws a slow line, P pauses and an arrow goes on. Wide, and on a phone
// (the title and the pause key). Watched in the game's frames, not in seconds, so a slow machine
// passes too. No errors.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const phone of [false, true]) {
      const context = await browser.newContext(phone ? { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 1000 } });
      const page = await context.newPage(), errors = watchErrors(page, base), at = phone ? ' on a phone' : '';
      await page.goto(`${base}/c64/qix/play.html`, { waitUntil: 'load' });
      const picture = () => page.locator('#pl-cv').evaluate(cv => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2]) | 0; return h; });
      // the empty screen, looked at before Start: on a slow machine the title is up before a look after it,
      // and that picture stands still until the tune ends, 80 seconds on
      const a = await picture();
      await page.locator('#pl-over button').click();
      const byte = a => page.evaluate(n => QixPlay.rt.M[n], a);
      const vector = async () => await byte(0xFFFF) << 8 | await byte(0xFFFE);
      const until = async (f, what) => {
        for (let i = 0; i < 900; i++) { if (await f()) return; await page.waitForTimeout(100); }
        assert.fail(what + at);
      };
      const frames = n => page.evaluate(() => QixPlay.rt.shown).then(from => until(async () => await page.evaluate(() => QixPlay.rt.shown) >= from + n, n + ' frames pass'));
      await until(async () => await byte(0x1881) === 0xFF || await byte(0x1881) === 1, 'the tune starts');
      await until(async () => await picture() !== a, 'the title comes up');

      if (phone) {
        assert.strictEqual(await page.locator('[data-key="STOP"]').isVisible(), true, 'the pause key is there to tap');
      } else {
        await page.locator('#pl-level').selectOption('5');
        await page.locator('#pl-screen').focus();
        await page.keyboard.press('Space');                    // a tap, down and up at once
        await until(async () => await byte(0x8256) === 0x0A, 'Space opens the menu');
        await frames(10);
        await page.keyboard.press('ArrowDown');
        await until(async () => await byte(0x8259) === 1, 'the arrow moves the bar');
        await frames(30);
        await page.keyboard.press('ArrowUp');
        await until(async () => await byte(0x8259) === 0, 'and back');
        await frames(30);
        await page.keyboard.press('Space');
        await until(async () => await vector() === 0x8392 && await byte(0xB7) === 5 && await byte(0xB8) === 70, 'a tap of Space starts a game on level 5');
        const x = await byte(0x31);
        await page.keyboard.down('ArrowRight');
        await until(async () => await byte(0x31) > x + 8, 'the right arrow moves the marker');
        await page.keyboard.up('ArrowRight');
        await page.keyboard.down('Space');
        await page.keyboard.down('ArrowUp');
        await until(async () => await byte(0x2B) & 0x80, 'Space and up start a line');
        await page.keyboard.up('ArrowUp');
        await page.keyboard.up('Space');
        await page.keyboard.press('KeyP');
        await until(async () => await page.evaluate(() => QixPlay.rt.paused), 'P pauses');
        await frames(110);                                     // the game fades its sound for 80 frames first
        await page.keyboard.press('ArrowLeft');
        await until(async () => !await page.evaluate(() => QixPlay.rt.paused), 'an arrow goes on');
        await frames(30);
      }
      assert.strictEqual(await page.locator('#pl-over').isHidden(), true, 'the port never stopped' + at);
      assert.deepStrictEqual(errors, [], 'errors' + at);
      await context.close();
    }
    console.log('OK - Play: the title, the menu, a game on the level picked, a line and the pause, wide and on a phone');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
