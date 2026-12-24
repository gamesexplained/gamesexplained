'use strict';
// Drives the Play tab in Chromium with real keys: Space on the picture
// brings the title up with its music, F3 deals random
// traps, a tap of Space starts a game and leaves the screen before the city, an arrow moves the
// Monitor and scrolls the map, holding Space with an arrow shoots, two quick taps with the second
// held send out the capture probe, P pauses and goes on, the City list starts a game in another city
// and keeps the title's choice, and Q ends a paused game. Wide, and on a phone (the title, a game and
// the list). Watched in the game's frames, not in seconds, so a slow machine passes too. No errors.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const phone of [false, true]) {
      const context = await browser.newContext(phone ? { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 1000 } });
      const page = await context.newPage(), errors = watchErrors(page, base), at = phone ? ' on a phone' : '';
      await page.goto(`${base}/c64/citadel/play.html`, { waitUntil: 'load' });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no wider than the window' + at);
      if (phone) await page.locator('#pl-over button').click(); else { await page.locator('#pl-screen').focus(); await page.keyboard.press('Space'); }
      // a byte of the game's memory, by the listing's name
      const byte = name => page.evaluate(n => CitadelPlay.rt.M[CitadelNames[n]], name);
      const until = async (f, what) => {
        for (let i = 0; i < 900; i++) { if (await f()) return; await page.waitForTimeout(100); }
        assert.fail(what + at);
      };
      const shown = () => page.evaluate(() => CitadelPlay.rt.shown);
      const frames = async n => { const from = await shown(); await until(async () => await shown() >= from + n, n + ' frames pass'); };
      const picture = () => page.locator('#pl-cv').evaluate(cv => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2]) | 0; return h; });
      const playing = async () => !(await byte('leaving_level')) && !(await byte('game_paused')) && !(await byte('entering_level'));
      await until(async () => await byte('music_playing') === 0xFF, 'the title comes up with its music');
      await frames(30);
      if (phone) assert.ok(await page.evaluate(() => { const r = [...document.querySelectorAll('.pc')].pop().getBoundingClientRect(); const c = document.getElementById('pl-cv').getBoundingClientRect(), top = document.elementFromPoint(c.left + c.width / 2, c.top + 3); return r.bottom <= innerHeight + 1 && document.getElementById('pl-screen').contains(top); }), 'the whole picture, the joystick and Fire are in sight after Start');
      if (!phone) {
        await page.keyboard.press('F3');
        await until(async () => await byte('random_traps') === 0xFF, 'F3 chooses random traps');
        await page.keyboard.press('Space');
        await until(async () => await byte('intro_music_on') === 0xFF, 'a tap of Space starts a game');
        await frames(20);
        await page.keyboard.press('Space');
        await until(playing, 'and another goes into the city');
        await frames(10);
        const x = await byte('monitor_cell_x'), y = await byte('monitor_cell_y'), a = await picture();
        for (const k of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) {
          await page.keyboard.down(k); await frames(24); await page.keyboard.up(k); await frames(20);
          if (await byte('monitor_cell_x') !== x || await byte('monitor_cell_y') !== y) break;
        }
        assert.ok(await byte('monitor_cell_x') !== x || await byte('monitor_cell_y') !== y, 'an arrow moves the Monitor');
        assert.notStrictEqual(await picture(), a, 'and the picture with it');
        // what the taps did is noted in the game's frames, so that nothing short is missed
        await page.evaluate(() => {
          const { rt } = CitadelPlay, N = CitadelNames, run = rt.runFrame, seen = window.seen = { shot: false, probe: false };
          rt.runFrame = () => { const F = run(); for (let i = 0; i < 4; i++) if (rt.M[N.shot_active + i]) seen.shot = true; if (rt.M[N.probe_out] && rt.M[N.probe_active]) seen.probe = true; return F; };
        });
        await page.keyboard.down('Space'); await page.keyboard.down('ArrowLeft'); await frames(12);
        await page.keyboard.up('Space'); await page.keyboard.up('ArrowLeft'); await frames(40);
        assert.strictEqual(await page.evaluate(() => window.seen.shot), true, 'Space and an arrow shoot');
        await page.keyboard.press('Space'); await page.keyboard.down('Space');
        await until(async () => await page.evaluate(() => window.seen.probe), 'two quick presses, the second held, send out the probe');
        await page.keyboard.up('Space');
        await until(async () => !(await byte('probe_active')), 'and letting go puts it away');
        await page.keyboard.press('KeyP');
        await until(async () => await byte('game_paused') === 0xFF, 'P pauses');
        await until(async () => await page.locator('#pl-status').textContent() === 'Paused', 'and the page says so');
        await frames(12);
        await page.keyboard.press('KeyP');
        await until(async () => await byte('game_paused') === 0, 'and goes on');
      }
      await page.locator('#pl-city').selectOption('6');
      await page.locator('#pl-go').click();
      await until(async () => await byte('current_level') === 10 && await byte('intro_music_on') === 0xFF, 'the City list goes to the Void city');
      assert.strictEqual(await byte('random_traps'), phone ? 0 : 0xFF, 'with the traps the title was set to' + at);
      await frames(20);
      if (phone) await page.evaluate(() => { const k = t => document.dispatchEvent(new KeyboardEvent(t, { code: 'Space', bubbles: true, cancelable: true })); document.getElementById('pl-screen').focus(); k('keydown'); k('keyup'); });
      else await page.keyboard.press('Space');
      await until(playing, 'and fire goes in');
      assert.strictEqual(await page.locator('#pl-city').inputValue(), '6', 'the list shows the city' + at);
      if (!phone) {
        await frames(12);
        await page.keyboard.press('KeyP');
        await until(async () => await byte('game_paused') === 0xFF, 'P pauses again');
        await frames(12);
        await page.keyboard.press('KeyQ');
        await until(async () => await byte('game_was_played') === 0xFF && await page.evaluate(() => CitadelPlay.rt.M[0xFFFF]) === 0xA5, 'Q goes back to the title');
      }
      assert.strictEqual(await page.locator('#pl-over').isHidden(), true, 'the port never stopped' + at);
      assert.deepStrictEqual(errors, [], 'errors' + at);
      await context.close();
    }
    console.log('OK - Play: the title, a game moved, shot, probed and paused, the City list and Q, wide and on a phone');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
