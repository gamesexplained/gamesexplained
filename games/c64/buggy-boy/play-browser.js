'use strict';
// Drives the Play tab in Chromium with real keys: the title comes up, a tap of Space leaves it for
// the course menu, a tap of the down arrow moves to the next course, Space starts the race, the up
// arrow drives, Space changes gear once a press, the road moves, P pauses and goes on, Enter gives
// the race up and the game goes on to its title. Wide, and on a phone, where the race is paused and
// given up with the keys in the list. Watched in the game's frames, not in seconds, so a slow
// machine passes too. No errors.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const phone of [false, true]) {
      const context = await browser.newContext(phone ? { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 1000 } });
      const page = await context.newPage(), errors = watchErrors(page, base), at = phone ? ' on a phone' : '';
      await page.goto(`${base}/c64/buggy-boy/play.html`, { waitUntil: 'load' });
      await page.locator('#pl-over button').click();
      const peek = a => page.evaluate(x => BuggyPlay.rt.M[typeof x === 'string' ? BuggyNames[x] : x], a);
      const until = async (f, what) => {
        for (let i = 0; i < 900; i++) { if (await f()) return; await page.waitForTimeout(100); }
        assert.fail(what + at);
      };
      const shown = () => page.evaluate(() => BuggyPlay.rt.shown);
      const frames = async n => { const from = await shown(); await until(async () => await shown() >= from + n, n + ' frames pass'); };
      const picture = () => page.locator('#pl-cv').evaluate(cv => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2]) | 0; return h; });
      const racing = async () => await peek(0xFFFF) !== 0x0C;
      const key = async k => phone ? page.locator(`#pl-keys [data-key="${k}"]`).tap() : page.keyboard.press(k);

      const blank = await picture();
      await until(async () => await picture() !== blank, 'the title comes up');
      await frames(60);
      const menu = async () => await peek(0x4411) === 0x1C && await peek(0x45F1) === 0x1C;
      for (let i = 0; i < 40 && !await menu(); i++) { await page.keyboard.press('Space'); await frames(50); }   // the credits, then the tables
      assert.ok(await menu(), 'a tap of Space leaves the title for the course menu' + at);
      await frames(20);
      const was = await peek('course');
      await page.keyboard.press('ArrowDown');
      await until(async () => await peek('course') === (was + 1) % 5, 'a tap of the down arrow moves to the next course');
      await frames(40);
      await page.keyboard.press('Space');
      await until(racing, 'Space starts the race');
      await page.keyboard.down('ArrowUp');
      await until(async () => await peek('road_speed') > 4, 'the up arrow drives the buggy');
      assert.strictEqual(await peek('gear_high'), 0, 'in LO' + at);
      await page.keyboard.press('Space');
      await until(async () => await peek('gear_high') === 1, 'Space changes to HI');
      await frames(10);
      await page.keyboard.press('Space');
      await until(async () => await peek('gear_high') === 0, 'and back to LO');
      const a = await picture(); await frames(20);
      assert.notStrictEqual(await picture(), a, 'the road moves' + at);

      await key('KeyP');
      await until(async () => await peek('pause_state') === 2, 'P pauses');
      const d = await peek('distance_lo'); await frames(60);
      assert.strictEqual(await peek('distance_lo'), d, 'the buggy waits' + at);
      await key('KeyP');
      await until(async () => await peek('pause_state') === 0, 'P goes on');
      await page.keyboard.up('ArrowUp');
      await key('Enter');
      await until(async () => !await racing(), 'Enter gives the race up');
      await frames(60);
      assert.strictEqual(await page.locator('#pl-over').isHidden(), true, 'the port never stopped' + at);
      assert.deepStrictEqual(errors, [], 'errors' + at);
      await context.close();
    }
    console.log('OK - Play: the title, the menu, a race driven, both gears, paused and given up, wide and on a phone');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
