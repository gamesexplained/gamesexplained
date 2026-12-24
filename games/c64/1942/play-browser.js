'use strict';
// Drives the Play tab in Chromium with real keys: the title runs and its picture changes, a tap of
// Space starts a game, the arrows fly the plane, Space fires, Z rolls, Pause holds the game and lets it
// go on, the stage picker starts a game at the stage picked, and Page Up goes back to the title. Wide,
// and on a phone (the title, the picker and RESTORE tapped in the list of keys). Watched in the game's
// frames, not in seconds, so a slow machine passes too. No errors.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const phone of [false, true]) {
      const context = await browser.newContext(phone ? { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 1000 } });
      const page = await context.newPage(), errors = watchErrors(page, base), at = phone ? ' on a phone' : '';
      await page.goto(`${base}/c64/1942/play.html`, { waitUntil: 'load' });
      // a stage picked before Start is pressed starts the game there
      await page.locator('[data-act="stage"]').selectOption('9');
      await page.waitForFunction(() => window.Play1942.rt && Play1942.rt.M[Play1942Names.stages_left] === 9 || !document.getElementById('pl-over').hidden && Play1942.rt, null, { timeout: 90000 });
      assert.strictEqual(await page.locator('#pl-over').isHidden(), true, 'a stage picked first starts the game');
      await page.reload({ waitUntil: 'load' });
      await page.locator('#pl-over button').click();
      // a byte of the game's memory, by the listing's name or by its address
      const byte = name => page.evaluate(n => Play1942.rt.M[typeof n === 'number' ? n : Play1942Names[n]], name);
      const until = async (f, what) => {
        for (let i = 0; i < 900; i++) { if (await f()) return; await page.waitForTimeout(100); }
        assert.fail(what + at);
      };
      const shown = () => page.evaluate(() => Play1942.rt.shown);
      const frames = async n => { const from = await shown(); await until(async () => await shown() >= from + n, n + ' frames pass'); };
      const picture = () => page.locator('#pl-cv').evaluate(cv => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2]) | 0; return h; });
      // which handlers the picture runs on: play's are in pages $20 and $21, the title's in $88 and $89
      const title = async () => (await byte(0xFFFF)) >> 1 === 0x44, plays = async () => (await byte(0xFFFF)) >> 1 === 0x10 && await byte('controls_on') === 1;
      const names = page.evaluate(() => ['controls_on', 'player_x', 'player_shot_on', 'rolling', 'stages_left'].filter(n => !(n in Play1942Names)));
      assert.deepStrictEqual(await names, [], 'the names this check uses');
      await until(title, 'the title comes up');
      const a = await picture();
      await until(async () => await picture() !== a, 'the title moves');

      if (!phone) {
        await page.keyboard.press('Space');                    // a tap, down and up at once
        await until(async () => await byte('stages_left') === 24 && await plays(), 'a tap of Space starts a game');
        const x = await byte('player_x');
        await page.keyboard.down('ArrowRight');
        await until(async () => await byte('player_x') > x + 8, 'the right arrow flies the plane');
        await page.keyboard.up('ArrowRight');
        // each looked for in every frame, since a shot is soon gone
        await page.evaluate(() => { const { rt } = Play1942, N = Play1942Names, run = rt.runFrame; window.seen = {}; rt.runFrame = () => { const F = run(); if (rt.M[N.player_shot_on + 1] || rt.M[N.player_shot_on + 5]) seen.shot = true; if (rt.M[N.rolling]) seen.roll = true; return F; }; });
        await page.keyboard.press('Space');
        await until(() => page.evaluate(() => window.seen.shot === true), 'Space fires');
        await page.keyboard.press('KeyZ');
        await until(() => page.evaluate(() => window.seen.roll === true), 'Z rolls');
        const pause = page.locator('[data-act="pause"]');
        await pause.click();
        assert.strictEqual(await pause.getAttribute('aria-pressed'), 'true');
        const held = await shown(); await page.waitForTimeout(400);
        assert.strictEqual(await shown(), held, 'Pause holds the game');
        await pause.click(); await frames(5);
      }
      await page.locator('[data-act="stage"]').selectOption('17');
      await until(async () => await byte('stages_left') === 17, 'the picker starts a game at stage 17');
      await until(plays, 'and it is played');
      await page.locator('#pl-screen').focus();
      if (phone) await page.locator('[data-key="RESTORE"]').tap(); else await page.keyboard.press('PageUp');
      await until(title, 'RESTORE goes back to the title');
      assert.strictEqual(await page.locator('#pl-over').isHidden(), true, 'the port never stopped' + at);
      assert.deepStrictEqual(errors, [], 'errors' + at);
      await context.close();
    }
    console.log('OK - Play: the title, a game, the pause, the stage picker and RESTORE, wide and on a phone');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
