'use strict';
// Drives the demonstrations on How it works, Discoveries, Controls, Levels, Graphics and Music in
// Chromium, wide and on a phone with touch on: each scene runs by itself once it is on the screen, its
// buttons change what happens in it, and the text beside it says what happened. A scene is watched to
// see that it runs, and then run on to its end at once, by the game's frames and not by the clock, so a
// slow machine passes too. No errors, no page wider than its screen.
//   node games/c64/spy-vs-spy/pages-browser.js
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const phone of [false, true]) {
      const context = await browser.newContext(phone ? { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } : { viewport: { width: 1150, height: 1000 } });
      const at = phone ? ' on a phone' : '';
      const page = await context.newPage(), errors = watchErrors(page, base);
      const open = async name => { await page.goto(`${base}/c64/spy-vs-spy/${name}.html`, { waitUntil: 'load' }); const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(wide <= 0, name + ' is ' + wide + ' pixels wider than the screen' + at); };
      const until = async (f, what) => { for (let i = 0; i < 600; i++) { if (await f()) return; await page.waitForTimeout(100); } assert.fail(what + at + ': ' + await page.evaluate(() => JSON.stringify({ scrolled: Math.round(scrollY), scenes: SpyShow.shows.map(s => [s.box.id, s.seen ? 'on the screen' : 'off it', s.st ? s.st.frames : 'not begun']), held: [...document.querySelectorAll('[aria-pressed="true"]')].map(b => b.textContent) }))); };
      const text = sel => page.locator(sel).first().textContent();
      const click = sel => page.locator(sel).first().click();
      const S = (id, f, ...a) => page.evaluate(([i, src, args]) => { const s = SpyShow.shows.find(x => x.box.id === i); return s && s.st ? (0, eval)('(' + src + ')')(s, ...args) : undefined; }, [id, f.toString(), a]);
      // on the screen, running by itself, more than two colours in its picture
      const runs = async id => {
        await page.locator('#' + id).scrollIntoViewIfNeeded(); await page.locator('#' + id + ' canvas').first().scrollIntoViewIfNeeded();
        await until(() => S(id, s => s.st.frames > 0), id + ' starts');
        const from = await S(id, s => s.st.frames);
        await until(() => S(id, (s, n) => s.st.frames !== n, from), id + ' runs');
        const colours = await page.locator('#' + id + ' canvas').evaluateAll(all => Math.max(...all.map(cv => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, n = new Set(); for (let i = 0; i < d.length; i += 404) n.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); return n.size; })));
        assert.ok(colours > 2, id + ' draws a picture' + at);
      };
      // run on to a condition, or to the scene's end, and drawn there
      const on = (id, cond = 's => s.st.data.done') => page.evaluate(([i, src]) => { const s = SpyShow.shows.find(x => x.box.id === i), f = (0, eval)('(' + src + ')'); for (let n = 0; n < 9000 && !f(s) && !s.st.ended; n++) s.st.frame(); s.draw(); return !!f(s); }, [id, cond]);
      const says = async (sel, re, what) => { const t = await text(sel); assert.match(t, re, what + at); };

      await open('mechanics');
      await runs('how-trap');
      for (const [k, pts, safe] of [['bomb', '−80', false], ['water', '−40', false], ['gun', '+40', true]]) {
        await click(`#how-trap-kind [data-k="${k}"]`);
        if (safe) await click('#how-trap-safe');
        assert.ok(await on('how-trap'), k + ' comes to its end');
        assert.strictEqual(await text('#how-trap-pts'), pts, k + '\'s points' + at);
      }
      await says('#how-trap-say', /scissors/, 'and the remedy is named');
      await runs('how-club');
      await page.selectOption('#how-club-foe', '0');
      assert.ok(await on('how-club', 's => s.st.score(0) === 80'), 'ten swings win the fight');
      await says('#how-club-say', /White wins/, 'and the page says so');
      // the stick, held on the pad
      await page.selectOption('#how-club-foe', '1');
      const before = await S('how-club', s => s.st.M[s.st.V.across]);
      const pad = await page.locator('#how-club .ss-left').boundingBox();
      if (phone) await page.evaluate(() => { const b = document.querySelector('#how-club .ss-left'); b.setPointerCapture = () => {}; b.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, bubbles: true })); });
      else { await page.locator('#how-club .ss-left').scrollIntoViewIfNeeded(); const p = await page.locator('#how-club .ss-left').boundingBox(); await page.mouse.move(p.x + 9, p.y + 9); await page.mouse.down(); }
      assert.ok(pad.width > 30, 'the pad\'s buttons are big enough for a thumb' + at);
      await until(() => S('how-club', (s, x) => s.st.M[s.st.V.across] !== x, before), 'the pad walks the white spy');
      if (phone) await page.evaluate(() => document.querySelector('#how-club .ss-left').dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, bubbles: true }))); else await page.mouse.up();
      await runs('how-meet'); assert.ok(await on('how-meet'), 'the meeting ends'); await says('#how-meet-say', /in the furniture/, 'both have lost what they held');
      await runs('how-sim');
      for (const k of ['turn', 'irq', 'bitmap']) await click(`#how-sim-bar [data-k="${k}"]`);
      await runs('how-lift');
      await runs('how-clock'); await click('#how-clock [data-cause="4"]'); await until(async () => /^[1-9]/.test(await text('#how-clock-owe')), 'a trap\'s 20 seconds are waiting to be paid');
      await page.locator('#svs-score-full').scrollIntoViewIfNeeded(); await click('#svs-score-full'); await click('#svs-score-btns [data-c="0"]');
      assert.strictEqual(await text('#svs-score-val'), '9970', '9,990 and 80 make 9,970' + at);
      await runs('how-air'); await click('#svs-score-escape'); assert.ok(await on('how-air', 's => s.st.M[s.st.V.airport]'), 'he gets to the airport');

      await open('discoveries');
      await page.locator('#disc-case').scrollIntoViewIfNeeded(); await until(async () => /^[1-9][0-9]+ embassies|^[1-9],/.test(await text('#disc-case-say')), 'embassies are rolled'); await says('#disc-case-say', /order in every one/, 'the five things keep their order');
      await runs('disc-own');
      for (const [w, near, re] of [['equal', false, /counted it as the longest/], ['longer', false, /goes round/], ['none', true, /umbrella first/]]) {
        await click(`#disc-own-way [data-w="${w}"]`); if (near) await click('#disc-own-near');
        assert.ok(await on('disc-own'), w + ' comes to its end'); await says('#disc-own-say', re, w);
      }
      assert.strictEqual(await page.locator('.disc-lv').count(), 8, 'the times of eight levels');
      await runs('disc-rec'); await click('#disc-rec-go'); await S('disc-rec', s => { s.st.stop(); for (let i = 0; i < 90; i++) { s.st.stick[0] = i < 50 ? 8 : 1; s.st.frame(); } s.st.stick[0] = 0; s.draw(); });
      await click('#disc-rec-play'); await until(async () => /plays the recording/.test(await text('#disc-rec-say')), 'the recording plays'); assert.ok(await page.locator('#disc-rec-tape i').count() > 0, 'and the tape shows');
      await runs('disc-desk'); await runs('disc-door'); await on('disc-desk'); await on('disc-door');
      assert.deepStrictEqual([await text('#disc-desk [data-pts]'), await text('#disc-door [data-pts]')], ['−80', '−40'], 'the desk takes 80 and the door 40' + at);
      await runs('disc-bomb'); assert.ok(await on('disc-bomb')); await says('#disc-bomb-say', /as he left it/, 'the bomb comes to nothing');
      await click('#disc-bomb-bar [data-s="1"]'); assert.ok(await on('disc-bomb')); await says('#disc-bomb-say', /goes off/, 'and goes off on a spy who stays');
      await runs('disc-map'); assert.ok(await on('disc-map')); await says('#disc-map-say', /puts it away/, 'the map is put away');
      await runs('disc-limit'); assert.ok(await on('disc-limit')); await says('#disc-limit-say', /buzzes/, 'the twelfth trap is refused');
      assert.strictEqual(await page.locator('#svs-traps tr').count(), 8); assert.ok(await page.locator('#svs-syms tr, #svs-syms-rest tr').count() > 20, 'the names are decoded');
      await page.locator('#disc-us').scrollIntoViewIfNeeded(); await until(async () => /the game begins/.test(await text('#disc-us-say')), 'the American machine starts the game'); await says('#disc-eu-say', /Given up [1-9]/, 'and the European one never does');

      // A button here holds a key in the scene further up and glides the page to it. A glide cut short leaves
      // the scene off the screen, where it stands still, so the page is asked to jump, as it does for a
      // reader who wants less motion.
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await open('controls');
      await runs('ct-live');
      const x = await S('ct-live', s => s.st.M[s.st.V.across + 1]);
      await page.locator('[data-try="2"]').click(); await until(() => S('ct-live', (s, a) => s.st.M[s.st.V.across + 1] !== a, x), 'the key 2 walks the black spy');
      await page.locator('[data-try="STOP"]').click(); await until(async () => /Paused/.test(await text('#ct-say')), 'RUN/STOP pauses');
      await click('#ct-clear'); await page.waitForTimeout(200); await page.locator('[data-try="STOP,black"]').click(); await until(async () => /RUN\/STOP does nothing/.test(await text('#ct-say')), 'and does nothing while the black spy\'s stick is held');
      await runs('ct-lesson'); await click('#ct-lesson-bar [data-k="search"]'); assert.ok(await on('ct-lesson'), 'the lesson ends');
      await page.emulateMedia({ reducedMotion: null });

      await open('levels');
      await until(async () => /^Room \d+\./.test(await text('#svs-map-read')), 'a room is described');
      const first = await text('#svs-map-read'); await click('#lv-roll'); await until(async () => await text('#svs-map-read') !== first, 'another embassy is rolled');
      for (let v = 1; v < 8; v++) { await click('#svs-map-next'); assert.strictEqual(await page.locator('#svs-map-level').inputValue(), String(v)); }
      await click('#lv-remedies'); await page.locator('#svs-map').click({ position: { x: 60, y: 40 } });
      await runs('lv-watch'); assert.ok(await on('lv-watch', 's => s.st.M[s.st.V.airport]'), 'the computer escapes'); await says('#lv-watch-say', /away, with/, 'and the page says so');
      await page.locator('#svs-route').scrollIntoViewIfNeeded(); await until(async () => /Found, 8 doors away/.test(await text('#svs-route-read')), 'the ripple finds the room');
      await runs('lv-hide'); await on('lv-hide', 's => s.st.data.won'); await says('#lv-hide-say', /out cold/, 'the hunt is won');
      await page.selectOption('#svs-goal-white', '0'); await says('#svs-goal-read', /fetch the next thing/, 'the plan follows the menus');

      await open('graphics');
      for (const id of ['svg-walk', 'svg-club', 'svg-traps', 'svg-held', 'svg-plane', 'svg-unused']) assert.ok(await page.locator('#' + id + ' canvas').count() > 0, id + ' has cards');
      const swing = page.locator('#svg-club canvas').first(), look = () => swing.evaluate(cv => cv.toDataURL()), still = await look(); await swing.scrollIntoViewIfNeeded(); await until(async () => await look() !== still, 'the club swings');
      await page.locator('#gr-room').scrollIntoViewIfNeeded(); await until(() => page.locator('.gr-steps .gr-done').count().then(n => n > 1), 'the room is built piece by piece');
      assert.strictEqual(await page.locator('#gr-fits figure').count(), 17);

      await open('music');
      await runs('mu-live'); await click('#mu-grid [data-n="4"]'); await on('mu-live', 's => s.st.M[s.st.V.held] === 12'); await until(async () => /Something found plays for/.test(await text('#mu-say')), 'the effect is named as it plays');
      await click('#mu-live [data-sound]');
      const sounds = () => page.evaluate(() => { const h = SpyShow.shows.find(x => x.box.id === 'mu-live').sound.host; return h && h.ctx.state === 'running' ? h.ctx.currentTime : 0; });
      await until(async () => await sounds() > 0, 'the sound starts'); const heard = await sounds(); await until(async () => await sounds() > heard + 0.3, 'and goes on');
      assert.strictEqual(await page.locator('#mu-live [data-sound]').getAttribute('aria-pressed'), 'true', 'its switch stays on' + at);
      await click('#mu-live [data-sound]'); await until(async () => await sounds() === 0, 'and the switch turns it off');
      assert.strictEqual(await page.locator('#mu-notes span').count(), 12);

      assert.deepStrictEqual(errors, [], 'no errors' + at);
      console.log('ok   every demonstration' + (phone ? ', on a phone' : ''));
      await context.close();
    }
  } finally { await stop(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
