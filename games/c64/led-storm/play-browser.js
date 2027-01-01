'use strict';
// Drives the Play tab in Chromium with real keys: the title runs and its picture changes, Space starts a
// game and leaves the map, the arrows drive the car, Space jumps, the Commodore key pauses, Pause holds
// the page and lets it go on, the stage picker starts a game at the stage picked, and Q gives it up.
// Wide, and on a phone (the picker, and Q tapped in the list of keys). Watched in the game's frames,
// not in seconds, so a slow machine passes too. No errors.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const phone of [false, true]) {
      const context = await browser.newContext(phone ? { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 1000 } });
      const page = await context.newPage(), errors = watchErrors(page, base), at = phone ? ' on a phone' : '';
      await page.goto(`${base}/c64/led-storm/play.html`, { waitUntil: 'load' });
      // a stage picked before Start is pressed starts the game there
      await page.locator('[data-act="stage"]').selectOption('9');
      await page.waitForFunction(() => window.LedStorm.rt && LedStorm.rt.M[LedStormNames.stage_number] === 8, null, { timeout: 90000 });
      assert.strictEqual(await page.locator('#pl-over').isHidden(), true, 'a stage picked first starts the game');
      await page.reload({ waitUntil: 'load' });
      await page.locator('#pl-over button').click();
      // a byte of the game's memory, by the listing's name or by its address
      const byte = name => page.evaluate(n => LedStorm.rt.M[typeof n === 'number' ? n : LedStormNames[n]], name);
      const until = async (f, what) => {
        for (let i = 0; i < 900; i++) { if (await f()) return; await page.waitForTimeout(100); }
        assert.fail(what + at);
      };
      const shown = () => page.evaluate(() => LedStorm.rt.shown);
      const frames = async n => { const from = await shown(); await until(async () => await shown() >= from + n, n + ' frames pass'); };
      const picture = () => page.locator('#pl-cv').evaluate(cv => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2]) | 0; return h; });
      // counts the steps of play, and notes the states the car passes through
      await page.evaluate(() => { const P = LedStorm.rt.P, M = LedStorm.rt.M, N = LedStormNames, run = P.run_schedule; window.seen = { steps: 0, states: {} }; P.run_schedule = () => { seen.steps++; seen.states[M[N.player_state]] = true; run(); }; });
      const steps = () => page.evaluate(() => window.seen.steps);
      // play has its own flag, which keeps the title's pages and the map off the play interrupts
      const plays = async () => { const n = await steps(); await frames(6); return await steps() > n; };
      const names = page.evaluate(() => ['stage_number', 'player_state', 'player_speed', 'road_fine_column', 'road_column'].filter(n => !(n in LedStormNames)));
      assert.deepStrictEqual(await names, [], 'the names this check uses');
      await frames(60);
      const a = await picture();
      await until(async () => await picture() !== a, 'the title moves');

      if (!phone) {
        // Space on the title, and again on the map
        await until(async () => { await page.keyboard.press('Space'); await frames(30); return plays(); }, 'Space starts a game and leaves the map');
        await page.keyboard.down('ArrowUp');
        await until(async () => await byte('player_speed') >= 4, 'the up arrow speeds the car up');
        const where = async () => await byte('road_column') * 8 + await byte('road_fine_column'), x = await where();
        await page.keyboard.down('ArrowRight');
        await until(async () => await where() !== x, 'the right arrow steers');
        await page.keyboard.up('ArrowRight');
        await until(async () => { await page.keyboard.press('Space'); await frames(20); return page.evaluate(() => window.seen.states[4] === true); }, 'Space jumps');
        await page.keyboard.up('ArrowUp');
        await page.keyboard.press('KeyC');
        await until(async () => !await plays(), 'the Commodore key pauses');
        await page.keyboard.press('KeyC');
        await until(plays, 'and lets the game go on');
        const pause = page.locator('[data-act="pause"]');
        await pause.click();
        assert.strictEqual(await pause.getAttribute('aria-pressed'), 'true');
        const held = await shown(); await page.waitForTimeout(400);
        assert.strictEqual(await shown(), held, 'Pause holds the game');
        await pause.click(); await frames(5);
      }
      await page.locator('[data-act="stage"]').selectOption('7');
      await until(async () => await byte('stage_number') === 6, 'the picker starts a game at stage 7');
      await page.locator('#pl-screen').focus();
      await until(async () => { await page.keyboard.press('Space'); await frames(30); return plays(); }, 'and it is played');
      if (phone) await page.locator('[data-key="Q"]').tap(); else await page.keyboard.press('KeyQ');
      await until(async () => !await plays(), 'Q gives the game up');
      assert.strictEqual(await page.locator('#pl-over').isHidden(), true, 'the port never stopped' + at);
      assert.deepStrictEqual(errors, [], 'errors' + at);
      await context.close();
    }
    console.log('OK - Play: the title, a game, the pauses, the stage picker and a game given up, wide and on a phone');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
