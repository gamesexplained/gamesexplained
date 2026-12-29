'use strict';
// Drives the Play tab in Chromium with real keys: the demonstration runs and its picture moves, the
// Two players button and F3 change the game's setting, Space starts a one-player game, the right
// arrow walks the white fighter, Space with it kicks, a tap shorter than a frame reaches the game,
// Give up goes back to the demonstration, and Pause holds the picture. Wide, and on a
// phone (the demonstration and its buttons). Watched in the game's frames, not in seconds, so a slow
// machine passes too. No errors.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const phone of [false, true]) {
      const context = await browser.newContext(phone ? { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 1000 } });
      const page = await context.newPage(), errors = watchErrors(page, base), at = phone ? ' on a phone' : '';
      await page.goto(`${base}/c64/way-of-the-exploding-fist/play.html`, { waitUntil: 'load' });
      await page.locator('#pl-over button').click();
      // a byte of the game's memory, by the listing's name
      const byte = name => page.evaluate(n => FistPlay.rt.M[FistNames[n]], name);
      const until = async (f, what) => {
        for (let i = 0; i < 600; i++) { if (await f()) return; await page.waitForTimeout(100); }
        assert.fail(what + at);
      };
      const frames = n => page.evaluate(() => FistPlay.rt.shown).then(from => until(async () => await page.evaluate(() => FistPlay.rt.shown) >= from + n, n + ' frames pass'));
      const picture = () => page.locator('#pl-cv').evaluate(cv => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2]) | 0; return h; });
      await until(async () => await byte('song') === 1 && await byte('fighter_move') !== 0x17, 'the demonstration begins');
      const a = await picture(); await frames(60);
      assert.notStrictEqual(await picture(), a, 'the demonstration moves' + at);

      const two = page.locator('[data-act="players"]');
      await two.click();
      await until(async () => await byte('players_minus_one') === 1, 'Two players sets the game to two');
      await until(async () => await two.getAttribute('aria-pressed') === 'true', 'and shows it');
      if (phone) await two.click(); else await page.keyboard.press('F3');
      await until(async () => await byte('players_minus_one') === 0, 'and back to one');

      if (!phone) {
        await page.keyboard.press('Space');                    // a tap, down and up at once
        await until(async () => await byte('game_running') === 1, 'a tap of Space starts a game');
        await until(async () => await byte('fighter_move') === 1, 'the fighters stand ready');
        await page.keyboard.down('ArrowRight');
        await until(async () => await byte('fighter_move') === 2, 'the right arrow walks forward');
        await page.keyboard.down('Space');
        await until(async () => [0x0C, 0x11].includes(await byte('fighter_move')), 'with Space it kicks');
        await page.keyboard.up('Space'); await page.keyboard.up('ArrowRight');
        const pause = page.locator('[data-act="pause"]');
        await pause.click();
        const p = await picture(); await page.waitForTimeout(400);
        assert.strictEqual(await picture(), p, 'Pause holds the picture');
        await pause.click();
        await page.locator('[data-act="abandon"]').click();
        await until(async () => await byte('game_running') === 0, 'Give up goes back to the demonstration');
      }
      assert.strictEqual(await page.locator('#pl-over').isHidden(), true, 'the port never stopped' + at);
      assert.deepStrictEqual(errors, [], 'errors' + at);
      await context.close();
    }
    console.log('OK - Play: the demonstration, the players, a game, Pause and Give up, wide and on a phone');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
