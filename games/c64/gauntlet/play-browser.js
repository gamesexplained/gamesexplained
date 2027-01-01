'use strict';
// Drives the Play tab in Chromium with real keys: the title comes up and its tune plays, Space goes
// on through the credits and the controls, the arrows point the glove at ONE and at a hero and X
// takes each, X starts the game, Z, which fires as well, starts
// the level, the arrows walk the hero, P and Pause stop and start the clock, the
// list goes to another maze, and Choose heroes goes back to the glove. Wide, and on a phone, where
// the thumb joystick does it. Watched in the game's frames, not in seconds, so a slow machine passes
// too. No errors.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const phone of [false, true]) {
      const context = await browser.newContext(phone ? { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 1000 } });
      const page = await context.newPage(), errors = watchErrors(page, base), at = phone ? ' on a phone' : '';
      await page.goto(`${base}/c64/gauntlet/play.html`, { waitUntil: 'load' });
      await page.locator('#pl-over button').click();
      const look = f => page.evaluate(f);
      const until = async (f, what) => {
        for (let i = 0; i < 900; i++) { if (await f()) return; await page.waitForTimeout(100); }
        assert.fail(what + at);
      };
      const shown = () => look(() => GauntletPlay.rt.shown);
      const frames = async n => { const from = await shown(); await until(async () => await shown() >= from + n, n + ' frames pass'); };
      const stage = () => look(() => GauntletPlay.rt.stage);
      const bitmap = () => look(() => (GauntletPlay.rt.vic[0x11] & 0x20) !== 0);
      const glove = () => look(() => { const { rt } = GauntletPlay; return rt.stage === 'front' && rt.vic[0x15] === 0x0F && rt.vic[0x1C] === 0x0F ? [rt.M[GauntletFrontNames.glove_x], rt.M[GauntletFrontNames.glove_y]] : null; });
      const music = () => look(() => GauntletPlay.rt.M[GauntletFrontNames.music_on]);
      const down = k => page.keyboard.down(k), up = k => page.keyboard.up(k);
      const tap = async k => { await down(k); await frames(4); await up(k); await frames(4); };

      await until(async () => await music() === 1 && await bitmap(), 'the title comes up with its tune');
      await tap('Space');
      await until(async () => !(await bitmap()), 'Space goes on to the credits');
      await frames(10); await tap('Space'); await frames(20); await tap('Space');
      await until(async () => await glove() !== null, 'and to the glove');
      // the glove to a place, one axis after the other: the keys go down and up in the page, timed in
      // the game's frames, since ONE is only eight lines high and this machine's clock is no match
      const point = (x, y) => page.evaluate(([x, y]) => new Promise(done => {
        const { rt } = GauntletPlay, run = rt.runFrame, F = GauntletFrontNames;
        const key = (type, code) => document.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }));
        let held = null;
        rt.runFrame = () => {
          const got = run(), dy = y - rt.M[F.glove_y], dx = x - rt.M[F.glove_x];
          const want = Math.abs(dy) > 2 ? (dy < 0 ? 'ArrowUp' : 'ArrowDown') : Math.abs(dx) > 2 ? (dx < 0 ? 'ArrowLeft' : 'ArrowRight') : null;
          if (want !== held) { if (held) key('keyup', held); if (want) key('keydown', want); held = want; }
          if (!want) { rt.runFrame = run; done(); }
          return got;
        };
      }), [x, y]);
      await point(0x40, 0x86);
      await tap('KeyX');
      await until(async () => await glove() === null, 'X on ONE takes it');
      await until(async () => await glove() !== null, 'and asks for player one\'s hero');
      await point(0x30, 0xB0);
      await tap('KeyX');
      await until(async () => await stage() === 'game', 'X on Thyra starts the game');
      assert.strictEqual(await look(() => GauntletPlay.rt.M[GauntletNames.selected_heroes]), 1, 'with the Valkyrie' + at);
      await until(async () => await look(() => GauntletPlay.rt.GAME.waiting === true), 'which waits for fire');
      await tap('KeyZ');
      const play = () => look(() => { const { rt } = GauntletPlay, M = rt.M, N = GauntletNames; return { on: M[N.player_state] === 1 && M[N.pass_count] > 2, x: M[N.player_world_x], y: M[N.player_world_y], file: M[N.level_file], passes: M[N.pass_count] }; });
      await until(async () => (await play()).on, 'fire starts level 1');

      // walking: whichever way is free
      const from = await play();
      let moved = false;
      for (const k of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) {
        await down(k); await frames(40); await up(k);
        const now = await play();
        if (now.x !== from.x || now.y !== from.y) { moved = true; break; }
      }
      assert.ok(moved, 'the arrows walk the hero' + at);

      if (!phone) {
        await page.keyboard.press('KeyP');
        const still = await shown(); await page.waitForTimeout(400);
        assert.strictEqual(await shown(), still, 'P stops the clock');
        await page.locator('[data-act="pause"]').click();
        await frames(5);
      }
      await page.locator('#pl-level').selectOption('40');
      await until(async () => { const p = await play(); return p.file === 40 && p.on; }, 'the list goes to maze 40');
      assert.strictEqual(await page.locator('#pl-level').inputValue(), '40', 'and shows it' + at);
      await page.locator('[data-act="heroes"]').click();
      await until(async () => await stage() === 'front' && await glove() !== null, 'Choose heroes goes back to the glove');
      if (phone) {                                 // the thumb on the pad's right half moves the glove right
        const was = await glove(), pad = page.locator('.pc-pad').first();
        {
          const b = await pad.boundingBox(), touch = await context.newCDPSession(page), p = { x: b.x + b.width * 0.85, y: b.y + b.height / 2 };
          await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] });
          await until(async () => { const h = await glove(); return h && h[0] > was[0] + 4; }, 'the thumb joystick moves the glove');
          await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        }
      }
      assert.strictEqual(await page.locator('#pl-over').isHidden(), true, 'the port never stopped' + at);
      assert.deepStrictEqual(errors, [], 'errors' + at);
      await context.close();
    }
    console.log('OK - Play: the title, the glove, a game walked, paused, taken to maze 40 and back to the glove, wide and on a phone');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
