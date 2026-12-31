'use strict';
// Drives the tabs beside Play in Chromium, wide and on a phone: every race opens and moves, and the
// ones the reader has a hand in do what the page says. test_stages.js holds the same scenes to the
// game's rules in node; this holds the page's own code: its buttons, pointers and drawing. The races run on
// the page's own clock (pageClock), so a slow machine sees the same frames.
const assert = require('assert');
const { start, pageClock, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const phone of [false, true]) {
      const context = await browser.newContext(phone ? { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 1000 } });
      const at = phone ? ' on a phone' : '';
      const visit = async name => {
        const page = await context.newPage(), clock = await pageClock(page), errors = watchErrors(page, base);
        await page.goto(`${base}/c64/buggy-boy/${name}.html`, { waitUntil: 'load' });
        await clock.hold();
        const until = async (f, ms, what) => assert(await clock.until(f, ms), what + at);
        const look = canvas => canvas.evaluate(c => { const d = new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer); let h = 0; for (let i = 0; i < d.length; i += 3) h = Math.imul(h, 31) + d[i] | 0; return h; });
        const moves = async (canvas, what) => { await canvas.scrollIntoViewIfNeeded(); const seen = new Set(); await until(async () => seen.add(await look(canvas)).size > 3, 4000, what + ' moves'); };
        // a race on the screen, open, with the page's time held
        const race = async scene => {
          const el = page.locator(`[data-scene="${scene}"]`), canvas = el.locator('canvas').first();
          await el.scrollIntoViewIfNeeded();
          await until(async () => { await page.waitForTimeout(20); return await el.getAttribute('data-ready') !== null; }, 60000, scene + ' opens');
          await canvas.scrollIntoViewIfNeeded();
          return { el, canvas, said: () => el.locator('.gs-say').innerText(), press: t => el.getByRole('button', { name: t, exact: true }).click(), get: f => page.evaluate(([s, src]) => (0, eval)('(' + src + ')')(BuggyScenes[s].view.st, BuggyNames, BuggyScenes[s]), [scene, f.toString()]) };
        };
        const says = (r, t, ms, what) => until(async () => (await r.said()).includes(t), ms, what);
        const done = async () => {
          const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          assert(wide <= 0, name + ' is wider than the screen by ' + wide + at);
          assert.deepStrictEqual(errors, [], name + at);
          await page.close();
        };
        return { page, clock, race, moves, until, says, look, done };
      };

      { // How it works
        const { page, race, moves, until, says, look, done } = await visit('how-it-works');
        const r = await race('road'); await moves(r.canvas, 'the road');
        const near = () => r.get((st, N) => st.M[N.road_left_kerb_x + 71]), was = await near();
        await r.canvas.evaluate(cv => { const b = cv.getBoundingClientRect(); cv.setPointerCapture = () => {}; cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: b.left + b.width * 0.2, clientY: b.top + b.height / 2, pointerId: 1, bubbles: true })); });
        await until(async () => await near() !== was, 3000, 'holding the picture steers');
        await r.press('Bend left'); await until(() => r.get((st) => (st.M[0x0490] << 24 >> 24) < 30), 6000, 'the button bends the road');
        const g = await race('stripes'); await g.press('Stop the colours'); await says(g, 'has stopped', 2000, 'the colours stop');
        const t = await race('thing'); await t.el.locator('select').selectOption('3'); await says(t, 'picture number 4', 9000, 'the wall grows');
        const p = await race('painted'); await p.press('Water'); await until(() => p.get((st, N) => st.M[N.water_far_row] > 20), 9000, 'the water comes');
        const frame = page.locator('#bb-frame'); await frame.scrollIntoViewIfNeeded(); const whole = await look(frame);
        await page.locator('#bb-irqs').getByRole('button', { name: 'Hills' }).click(); assert.notStrictEqual(await look(frame), whole, 'the frame shows one band' + at);
        await moves(page.locator('#bb-drag'), 'the drag race');
        await page.locator('#bb-drag-bar button').first().click(); await until(() => page.evaluate(() => BuggyDragRace.race.cars[3].M[BuggyNames.gear_high] === 1), 2000, 'the reader changes gear');
        await moves(page.locator('#bb-points canvas').nth(3), 'the TIME gate in the table');
        assert.strictEqual(await page.locator('#bb-clock tr').count(), 6);
        const f = await race('finish'); await says(f, 'GOAL!', 9000, 'the finish');
        await done();
      }
      { // Discoveries
        const { race, until, says, done } = await visit('discoveries');
        await says(await race('creep'), 'went to 50', 9000, 'the wall');
        await says(await race('owed'), 'They are gone', 9000, 'the flag after the gate');
        await says(await race('coast'), 'Through', 9000, 'the checkpoint on no time');
        const j = await race('jump'); await says(j, 'far side', 9000, 'the jump'); await j.press('Without the log'); await says(j, 'log taken away', 9000, 'the wall without it');
        const a = await race('leg2'), b = await race('leg4'); await a.el.locator('select').selectOption('3');
        await until(async () => await b.get(st => st.scene.course === 3 && st.distance > 20), 9000, 'both legs go to the course chosen');
        await says(await race('bonus'), 'Put on the score', 20000, 'the bonuses');
        const k = await race('keys'); await k.press('N'); await says(k, 'Paused', 2000, 'N pauses'); await k.press('RUN/STOP'); await says(k, 'Racing', 3000, 'and RUN/STOP goes on');
        await says(await race('units'), 'took off 3', 6000, 'the units');
        const f = await race('flags'), next = await f.get((st, N, s) => s.order(st)[0]);
        await (await race('sea')).canvas.isVisible(); await f.canvas.scrollIntoViewIfNeeded();
        await f.press(['', '', 'Blue', 'Purple', 'Red', 'Cyan', 'Yellow'][next]); await says(f, '1 of 5', 4000, 'the flag fills a box');
        await done();
      }
      { // Graphics
        const { page, race, moves, says, done } = await visit('graphics');
        const m = await race('moves'); await moves(m.canvas, 'the buggy'); await m.press('Crash'); await says(m, 'Four pairs', 1000, 'the crash');
        const cast = page.locator('#bb-cast canvas'); assert(await cast.count() > 15, 'Offroad\'s cast' + at); await moves(cast.nth(3), 'the cast');
        await page.locator('#bb-cast-course').selectOption('3'); assert(await page.locator('#bb-cast figcaption', { hasText: 'Cactus' }).count(), 'West has its cactus' + at);
        const o = await race('other'); await moves(o.canvas, 'the other buggy'); await moves(page.locator('#bb-tiny'), 'its sizes');
        await done();
      }
      { // Levels
        const { page, race, until, done } = await visit('levels');
        const d = await race('drive'); await until(() => page.evaluate(() => document.getElementById('bb-leg').width > 3000), 2000, 'the strip');
        await page.locator('#bb-next').click(); await until(() => d.get(st => st.scene.course === 1), 4000, 'the next course');
        await page.locator('#bb-box').scrollIntoViewIfNeeded();
        const from = await page.locator('#bb-leg').evaluate(cv => { const b = cv.getBoundingClientRect(); cv.dispatchEvent(new MouseEvent('click', { clientX: b.left + 1500, clientY: b.top + 50, bubbles: true })); return 1000; });
        await until(() => d.get(`st => Math.abs(st.distance - ${from}) < 40`), 3000, 'a click on the strip goes there');
        await page.locator('#bb-leg-bar button').nth(1).click(); await until(() => d.get(st => st.leg === 1), 3000, 'leg 2');
        assert(await page.locator('#bb-legs tr').count() > 100, 'the records' + at);
        await done();
      }
      { // Controls
        const { page, race, says, until, done } = await visit('controls');
        const s = await race('stick'); await s.canvas.focus(); await page.keyboard.down('ArrowLeft'); await says(s, 'sharp left', 4000, 'the arrow key'); await page.keyboard.up('ArrowLeft'); await says(s, 'straight on', 4000, 'and back');
        const k = await race('keys'); await page.locator('#bb-kb button', { hasText: /^V$/ }).click(); await k.canvas.scrollIntoViewIfNeeded(); await says(k, 'Paused', 3000, 'V on the page\'s keyboard pauses');
        await until(async () => true, 100, '');
        await done();
      }
      { // Music: its buttons are played by kit/c64/sid_check.js
        const { page, done } = await visit('music');
        await page.waitForFunction(() => document.querySelectorAll('#bb-tunes button').length >= 10 && document.querySelectorAll('#bb-sfx button').length >= 6, null, { polling: 100, timeout: 30000 }).catch(() => assert.fail('the players' + at));
        await done();
      }
      await context.close();
    }
    console.log('OK - the races on How it works, Discoveries, Graphics, Levels and Controls run and answer, wide and on a phone');
  } finally {
    await stop();
  }
})().catch(e => { console.error(e); process.exit(1); });
