'use strict';
// Drives the Play tab in Chromium with real keys: the title comes up with its music, the right arrow
// and the left change the players, the level button and a tap of Space start a game at level 5, the
// arrows steer and fly the ship, Space fires, P pauses the game, the menu opens, fire ends the pause,
// and Quit goes back to the title. On a phone, the title and its buttons. Watched in the game's own
// frames, so a slow machine passes too. No errors.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const phone of [false, true]) {
      const context = await browser.newContext(phone ? { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 1000 } });
      const page = await context.newPage(), errors = watchErrors(page, base), at = phone ? ' on a phone' : '';
      await page.goto(`${base}/c64/hunters-moon/play.html`, { waitUntil: 'load' });
      await page.locator('#pl-over button').click();
      // a byte of the game's memory, by the listing's name
      const byte = name => page.evaluate(n => HunterPlay.rt.M[HunterNames[n]], name);
      const until = async (f, what) => {
        for (let i = 0; i < 900; i++) { if (await f()) return; await page.waitForTimeout(100); }
        assert.fail(what + at);
      };
      const shown = () => page.evaluate(() => HunterPlay.rt.shown);
      const frames = async n => { const from = await shown(); await until(async () => await shown() >= from + n, n + ' frames pass'); };
      const press = async (key, n = 6) => { await page.keyboard.down(key); await frames(n); await page.keyboard.up(key); };
      const inPlay = async () => await byte('level_frozen') === 0 && await byte('level_won') === 0;
      const level = page.locator('[data-act="level"]');
      await until(async () => await byte('music_state') === 0xAB, 'the title comes up with its music');
      await frames(60);
      assert.strictEqual(await level.textContent(), 'Start at level 1');
      await level.click();
      await until(async () => await level.textContent() === 'Start at level 5', 'the button chooses level 5');
      if (!phone) {
        await press('ArrowRight');
        await until(async () => await byte('two_players') === 0xFF, 'the right arrow is two players');
        await press('ArrowLeft');
        await until(async () => await byte('two_players') === 0, 'the left arrow is one');
        await page.keyboard.press('Space');                    // a tap, down and up at once
        await until(async () => await byte('new_game') === 0 && await byte('level') === 4, 'a tap of Space starts a game at level 5');
        for (let i = 0; i < 40 && !await inPlay(); i++) { await press('Space'); await frames(20); }
        assert.ok(await inPlay(), 'and fire launches the ship');

        // the ship is made safe, so that what follows does not race the level's workers
        await page.evaluate(() => { const { rt } = HunterPlay; rt.M[HunterNames.shield_on] = 0xFF; });
        const col = await byte('view_col'), row = await byte('view_row');
        await page.keyboard.down('ArrowDown');
        await until(async () => await byte('view_col') !== col || await byte('view_row') !== row || await byte('heading') !== 3, 'an arrow turns or moves the ship');
        await page.keyboard.up('ArrowDown');
        await page.keyboard.down('Space');
        await until(async () => await byte('shot_live') || await byte('shot_live_1') || await byte('shot_live_2'), 'Space fires');
        await page.keyboard.up('Space');
        // the ship may meet a wall at any time, and the game does not pause while its next one waits
        const again = async f => { for (let i = 0; i < 60; i++) { if (await inPlay()) { await f(); await frames(16); if (await byte('paused')) return; } else { await press('Space'); await frames(20); } } assert.fail('the game never paused'); };
        await again(() => page.keyboard.press('KeyP'));
        await press('ArrowDown');
        await until(async () => await byte('message_no') === 13, 'an arrow opens the pause menu');
        await frames(12);
        await page.keyboard.press('Space');
        await until(async () => await byte('paused') === 0, 'fire on the first row goes on');
        await page.locator('[data-act="quit"]').click();
        await until(async () => await byte('pattern_title') === 0xFF && await byte('music_state') === 0xAB, 'Quit goes back to the title');
      }
      assert.strictEqual(await page.locator('#pl-over').isHidden(), true, 'the port never stopped' + at);
      assert.deepStrictEqual(errors, [], 'errors' + at);
      await context.close();
    }
    console.log('OK - Play: the title, the players, a game at level 5 flown, fired, paused and left, wide and on a phone');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
