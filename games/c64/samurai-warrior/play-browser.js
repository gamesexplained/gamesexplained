'use strict';
// Drives the Play tab in Chromium with real keys: a button under the picture starts a game in that area
// before Start is pressed; in play another button moves Usagi on with the karma he has, from a pause too;
// Space and Z are both fire; and while a name is typed for the table both are letters again, Alt is never
// fire. Wide, and the area buttons on a phone. Watched in the game's frames, not in seconds. No errors.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const phone of [false, true]) {
      const context = await browser.newContext(phone ? { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 1000 } });
      const page = await context.newPage(), errors = watchErrors(page, base), at = phone ? ' on a phone' : '';
      await page.goto(`${base}/c64/samurai-warrior/play.html`, { waitUntil: 'load' });
      const until = async (f, what) => { for (let i = 0; i < 300; i++) { if (await f()) return; await page.waitForTimeout(100); } assert.fail(what + at); };
      const byte = a => page.evaluate(n => SWPlay.rt.M[n], a);
      const frames = async n => { const from = await page.evaluate(() => SWPlay.rt.shown); await until(async () => await page.evaluate(() => SWPlay.rt.shown) >= from + n, n + ' frames pass'); };
      const go = n => page.locator('#pl-levels button').nth(n - 1).click();
      // the areas the game builds, noted as it builds them, from the first
      await page.evaluate(() => { const make = SWPage.create; window.built = []; SWPage.create = o => { const rt = make(o), f = rt.P.area_setup; rt.P.area_setup = r => { built.push(r.a); return f.call(rt.P, r); }; return rt; }; });
      const built = n => until(() => page.evaluate(k => built.at(-1) === k && !!(SWPlay.rt.M[0x62] & 0x40), n), 'area ' + n + ' starts');

      await go(5); await built(5); await frames(30);
      assert.strictEqual(await byte(0xC9), 0x50, 'a new game in an area has 50 karma' + at);
      assert.strictEqual(await byte(0x2714), 9, 'and 9 health' + at);
      if (!phone) {
        await page.evaluate(() => { SWPlay.rt.M[0xC9] = 0x77; });
        await go(9); await built(9); await frames(30);
        assert.strictEqual(await byte(0xC9), 0x77, 'the karma goes with him');
        await page.keyboard.press('F7'); await frames(60);
        await go(14); await built(14); await frames(30);
        // each fire key reaches the stick in port 2, and Alt does not
        const fire = () => page.evaluate(() => !(SWPlay.rt.input.joy & 16));
        for (const [key, want] of [['Space', true], ['KeyZ', true], ['Alt', false]]) {
          await page.keyboard.down(key); assert.strictEqual(await fire(), want, key + ' and fire');
          await page.keyboard.up(key); await until(async () => !await fire(), key + ' is let go');
        }
        // the end of a game with a high score: Z and Space are typed into the name
        await page.evaluate(() => { const M = SWPlay.rt.M; window.names = []; const P = SWPlay.rt.P, f = P.name_enter; P.name_enter = function* (r) { names.push(r.x); return yield* f.call(P, r); }; M[0xCA] = 3; M[0xAC] = 0xFF; M[0xAE] = 1; });
        await until(() => page.evaluate(() => names.length > 0), 'the table asks for a name'); await frames(20);
        for (const k of ['KeyZ', 'KeyA']) { await page.keyboard.press(k); await frames(12); }
        await page.keyboard.press('Space'); await frames(12);
        await page.keyboard.press('KeyZ'); await frames(12);
        const length = await page.evaluate(() => SWPlay.rt.M[0x3D41]);
        assert.strictEqual(length, 4, 'Z, A, a space and Z are four letters of the name');
      }
      assert.deepStrictEqual(errors, [], 'no errors' + at);
      await context.close();
    }
    console.log('ok: the area buttons, Space and Z as fire, and both as letters in a name');
  } finally { await stop(); }
})().catch(e => { console.error(e); process.exit(1); });
