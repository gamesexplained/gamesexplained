'use strict';
// Drives the Play tab in Chromium with real keys: the title comes up and its music plays, the
// Players button and F1 change the game's setting, a tap of Space starts a game, the Manta leaves
// its transporter, Space fires as often as it is tapped, P pauses the game and Pause goes on, the
// up arrow flies the Manta and the Dreadnought scrolls, and Give up goes back to the title. Wide, and on a phone (the title and its button). Watched in the game's
// frames, not in seconds, so a slow machine passes too. No errors.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const phone of [false, true]) {
      const context = await browser.newContext(phone ? { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 1000 } });
      const page = await context.newPage(), errors = watchErrors(page, base), at = phone ? ' on a phone' : '';
      await page.goto(`${base}/c64/uridium/play.html`, { waitUntil: 'load' });
      await page.locator('#pl-over button').click();
      // a byte of the game's memory, by the listing's name
      const byte = name => page.evaluate(n => UridiumPlay.rt.M[UridiumNames[n]], name);
      const until = async (f, what) => {
        for (let i = 0; i < 900; i++) { if (await f()) return; await page.waitForTimeout(100); }
        assert.fail(what + at);
      };
      const shown = () => page.evaluate(() => UridiumPlay.rt.shown);
      const frames = async n => { const from = await shown(); await until(async () => await shown() >= from + n, n + ' frames pass'); };
      const picture = () => page.locator('#pl-cv').evaluate(cv => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2]) | 0; return h; });
      await until(async () => await byte('sound_mode') === 1, 'the title comes up with its music');
      await frames(30);

      const players = page.locator('[data-act="players"]');
      assert.strictEqual(await players.textContent(), 'Players: 1');
      await players.click();
      await until(async () => await byte('players') === 2, 'Players sets the game to two on one stick');
      await until(async () => (await players.textContent()).includes('one stick'), 'and says so');
      if (phone) { await players.click(); await until(async () => await byte('players') === 0, 'then to a stick each'); } else {
        await page.keyboard.press('F1');
        await until(async () => await byte('players') === 1, 'F1 goes back to one');

        // As the Manta comes out of its transporter: six quick taps of fire all reach the game and
        // fire, with the stick held down none of them rolls the Manta, and then a tap of P pauses.
        // All of it is timed in the game's frames, from the first in which the Manta flies: left
        // to itself the Manta soon hits something, and while it blows up the game reads neither
        // the stick nor RUN/STOP, so keys pressed by this machine's clock can come too late.
        await page.evaluate(() => {
          const { rt } = UridiumPlay, N = UridiumNames, run = rt.runFrame;
          const key = (type, code) => document.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }));
          const seen = window.seen = { turns: 0, rolled: false, shot: false, done: false, n: 0 };
          let was = 0, look = 0;
          while (rt.M[N.rotating_lo + look] + 256 * rt.M[N.rotating_hi + look] !== N.pause_check) if (++look > 7) throw new Error('no look for RUN/STOP');
          rt.runFrame = () => {
            // fire let go too, or the first tap would run into the one that started the game
            if (seen.n === 0 && !(rt.M[N.game_mode] === 2 && rt.M[N.manta_state] === 1 && rt.M[N.speed] !== 0 && rt.M[N.fire] !== 0)) return run();
            if (seen.n === 0) { was = rt.M[N.fire]; key('keydown', 'ArrowDown'); }
            if (seen.n < 42 && seen.n % 7 === 0) key('keydown', 'Space');   // a tap every seven frames, three of them down
            if (seen.n < 42 && seen.n % 7 === 3) key('keyup', 'Space');
            if (seen.n === 60) key('keyup', 'ArrowDown');
            // the game looks for RUN/STOP in one frame of eight: P goes down just after a look, the longest wait
            if (seen.n > 60 && (rt.M[N.frame] & 7) === look) { key('keydown', 'KeyP'); key('keyup', 'KeyP'); rt.runFrame = run; seen.done = true; }
            seen.n++;
            const F = run();
            if (rt.M[N.fire] !== was) { was = rt.M[N.fire]; seen.turns++; }
            if ((rt.M[N.manta_state] & 3) !== 1) seen.rolled = true;
            for (let x = 0; x < 6; x++) if (rt.M[N.shot_step + x]) seen.shot = true;
            return F;
          };
        });
        await page.keyboard.press('Space');                    // a tap, down and up at once
        await until(async () => await byte('game_mode') >= 2, 'a tap of Space starts a game');
        await until(async () => await page.evaluate(() => window.seen.done) === true, 'the Manta flies out of its transporter and the taps are made');
        const seen = await page.evaluate(() => window.seen);
        assert.strictEqual(seen.shot, true, 'Space fires');
        assert.strictEqual(seen.turns, 12, 'six taps of fire are six');
        assert.strictEqual(seen.rolled, false, 'and roll nothing');
        await until(async () => await byte('game_mode') === 3, 'P pauses');
        await until(async () => await page.locator('[data-act="pause"]').getAttribute('aria-pressed') === 'true', 'and Pause shows it');
        await frames(40);
        await page.locator('[data-act="pause"]').click();
        await until(async () => await byte('game_mode') === 2, 'Pause goes on');
        await page.keyboard.down('ArrowUp');
        await until(async () => await byte('manta_y') === 0x62, 'the up arrow takes it to the top');
        await page.keyboard.up('ArrowUp');
        const a = await picture(); await frames(20);
        assert.notStrictEqual(await picture(), a, 'the Dreadnought scrolls');
        await page.locator('[data-act="abandon"]').click();
        await until(async () => await byte('game_mode') === 0, 'Give up goes back to the title');
        await until(async () => await byte('sound_mode') === 1, 'and its music');
      }
      assert.strictEqual(await page.locator('#pl-over').isHidden(), true, 'the port never stopped' + at);
      assert.deepStrictEqual(errors, [], 'errors' + at);
      await context.close();
    }
    console.log('OK - Play: the title, the players, a game flown, fired, paused and given up, wide and on a phone');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
