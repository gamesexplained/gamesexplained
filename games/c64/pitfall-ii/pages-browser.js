'use strict';
// Drives the pages beside Play in Chromium: every demonstration opens and moves, and the ones a reader
// steers or sets do what the page says, wide and on a phone's screen with touch. The scenes run on the page's
// own clock (pageClock), held from the start, so a slow machine sees the same frames.
const assert = require('assert');
const { start, pageClock, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const phone of [false, true]) {
      const context = await browser.newContext(phone ? { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 1000 } });
      const at = phone ? ' on a phone' : '';
      const until = async (clock, f, ms, what) => assert(await clock.until(f, ms), what + at);
      const visit = async name => {
        const page = await context.newPage(), clock = await pageClock(page), errors = watchErrors(page, base);
        await page.goto(`${base}/c64/pitfall-ii/${name}.html`, { waitUntil: 'load' });
        await clock.hold();
        const hash = sel => page.locator(sel).evaluate(c => { const d = new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer); let h = 0; for (let i = 0; i < d.length; i++) h = Math.imul(h, 31) + d[i] | 0; return h; });
        const moves = async (sel, what) => { await page.locator(sel).scrollIntoViewIfNeeded(); const seen = new Set(); await until(clock, async () => seen.add(await hash(sel)).size > 3, 9000, what + ' moves'); };
        const scene = async name => {
          const el = page.locator(`[data-scene="${name}"]`);
          await el.scrollIntoViewIfNeeded();
          await until(clock, async () => { await page.waitForTimeout(20); return await el.getAttribute('data-ready') !== null; }, 60000, name + ' opens');
          await el.locator('canvas').scrollIntoViewIfNeeded();
          return { el, said: () => el.locator('.pv-say').innerText(), press: t => el.getByRole('button', { name: t, exact: true }).click(), st: f => page.evaluate(([s, src]) => (0, eval)('(' + src + ')')(PFScenes[s].view.st), [name, f.toString()]) };
        };
        const done = async () => {
          const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          assert(wide <= 0, name + ' is wider than the screen by ' + wide + at);
          assert.deepStrictEqual(errors, [], name + at);
          await page.close();
        };
        return { page, clock, scene, moves, hash, done };
      };
      // a tap or a click at a part of a picture
      const tap = async (page, sel, fx, fy) => { const l = page.locator(sel); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(); await l.click({ position: { x: b.width * fx, y: b.height * fy } }); };

      { // the Overview
        const { page, done } = await visit('index');
        for (const id of ['game', 'claims', 'people', 'reception']) assert(await page.locator('#' + id).count(), 'the Overview has #' + id);
        await done();
      }
      { // How it works
        const { page, clock, scene, moves, done } = await visit('how-it-works');
        const h = await scene('home');
        await until(clock, async () => (await h.said()).startsWith('Back at the cross after 241 frames: 1,687'), 12000, 'the trip shown first ends as counted');
        await tap(page, '#pf-homemap', 0.09, 0.28);
        assert.deepStrictEqual(await h.st(st => [st.harry().col, st.harry().state]), [0, 24], 'a click on the map hits Harry there' + at);
        await tap(page, '#pf-homemap', (320 * 7 + 84) / 2560, (48 * 7 + 28) / 1536);
        assert.deepStrictEqual(await h.st(st => [st.M[0x4F], st.M[0x1B] - 3]), [7, 4], 'a click on a cross makes it the last one touched' + at);
        const s = await scene('states');
        await page.locator('.pf-state').nth(18).click();
        await s.el.locator('canvas').scrollIntoViewIfNeeded();
        await until(clock, async () => (await s.said()).startsWith('18, riding a balloon'), 2000, 'a state picked is shown');
        const c = await scene('creatures');
        await c.press('Frog');
        assert.match(await c.said(), /^Leaps over the ladder/);
        for (const n of ['shaft', 'jump', 'scroll']) { await scene(n); await moves(`[data-scene="${n}"] canvas`, n); }
        const j = await scene('jump'), right = j.el.locator('.pv-pad button').nth(1), x = await j.st(st => st.harry().x);
        await right.scrollIntoViewIfNeeded();
        { const b = await right.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); }
        await until(clock, () => j.st(st => st.harry().x).then(n => n > x + 20), 3000, 'the reader walks him right');
        await page.mouse.up();
        assert.strictEqual(await page.evaluate(() => PFScenes.jump.view.held), 0, 'and lets go' + at);
        await page.locator('#pf-bandmap').scrollIntoViewIfNeeded();
        await until(clock, async () => { await page.waitForTimeout(20); return (await page.locator('#pf-band-info').innerText()).includes('Holds Rhonda'); }, 20000, 'the band shown first is Rhonda\'s');
        await page.getByRole('button', { name: 'Band below' }).click();
        assert.match(await page.locator('#pf-band-info').innerText(), /^Screen 4, band 6\..*a scorpion/);
        await scene('beam');
        await page.locator('#pf-line').fill('70');
        await clock.run(200);
        assert.strictEqual(await page.evaluate(() => PFScenes.beam.line), 70, 'the slider holds the beam' + at);
        await done();
      }
      { // Discoveries
        const { page, clock, scene, done } = await visit('discoveries');
        const r = await scene('thrown');
        await until(clock, async () => (await r.said()).startsWith('He never moved'), 9000, 'the rat throws him');
        const c = await scene('caught');
        await until(clock, async () => (await c.said()).includes('%00000010'), 20000, 'the rat is caught');
        const i = await scene('idle');
        await i.press('Forward to 87:00');
        await until(clock, async () => (await i.said()).includes('dark'), 20000, 'the screen goes dark');
        const d = await scene('restore');
        await d.press('RESTORE');
        await until(clock, async () => (await d.said()).includes('from its first instruction'), 4000, 'RESTORE starts the program');
        const t = await scene('tall');
        await until(clock, async () => (await t.said()).includes('33'), 6000, 'the tall jump');
        await t.press('One screen to the left');
        await until(clock, async () => (await t.said()).includes('11'), 6000, 'and the ordinary one');
        for (const n of ['won', 'broke', 'fall', 'waterfall']) await scene(n);
        assert.strictEqual(await page.locator('#pf-cuts canvas').count(), 4, 'the four unused pictures' + at);
        await done();
      }
      { // Controls
        const { page, clock, scene, done } = await visit('controls');
        const c = await scene('controls');
        await c.press('In the river');
        await until(clock, async () => (await page.locator('#pf-does').innerText()).includes('swim left'), 3000, 'the table is the river\'s');
        const k = await scene('keys');
        await k.press('RUN/STOP');
        await until(clock, async () => (await k.said()).startsWith('Paused'), 3000, 'RUN/STOP pauses');
        await done();
      }
      { // Map
        const { page, clock, scene, moves, done } = await visit('levels');
        const v = await scene('visit');
        await page.locator('#pf-map').scrollIntoViewIfNeeded();
        await until(clock, async () => { await page.waitForTimeout(20); return await page.locator('#pf-map').getAttribute('data-ready') !== null; }, 30000, 'the map draws');
        await moves('#pf-map', 'the cavern');
        await tap(page, '#pf-map', (320 * 5 + 200) / 2560, (48 * 9 - 12) / 1536);
        assert.deepStrictEqual(await v.st(st => [st.harry().col, st.harry().row]), [5, 6], 'a click puts Harry on the floor below it' + at);
        assert.strictEqual(await page.locator('#pf-sum').innerText(), '195,000');
        await done();
      }
      { // Graphics
        const { page, clock, scene, moves, done } = await visit('graphics');
        await until(clock, async () => { await page.waitForTimeout(20); return await page.locator('#pf-unused canvas').count() === 27; }, 30000, 'the 27 unseen shapes');
        assert.strictEqual(await page.locator('#pf-homes canvas').count(), 6);
        await moves('#pf-homes figure:first-child canvas', 'the bat'); await moves('#pf-river', 'the river');
        await scene('credits'); await moves('[data-scene="credits"] canvas', 'the credits');
        await done();
      }
      { // Sound: a button plays its tune or effect, and the picture follows
        const { page, clock, scene, done } = await visit('sound');
        for (const [box, button, name, said] of [['#pf-sid', 'Harry floating home', 'moment', 'Harry floating home.'], ['#pf-sfx', 'A balloon bursts', 'event', 'The balloon reaches the top']]) {
          const s = await scene(name);
          await page.locator(box + ' button', { hasText: button }).click();
          await until(clock, async () => { await page.waitForTimeout(20); return (await s.said()).startsWith(said); }, 15000, button + ' shows its moment');
        }
        await done();
      }
      await context.close();
    }
    console.log('pitfall-ii pages: every demonstration opened, moved and answered, wide and on a phone');
  } finally { await stop(); }
})().catch(e => { console.error('FAIL:', e); process.exit(1); });
