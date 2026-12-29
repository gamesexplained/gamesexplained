'use strict';
// Drives the demonstrations of the tabs beside Play in Chromium: every chamber opens and moves, and the
// ones a reader steers do what the page says, with a mouse and, on a phone's screen, by touch. The
// chambers run on the page's own clock (pageClock), so a slow machine sees the same frames. It is held from
// the start and only until() moves it: left to run, a machine too slow for four chambers at once falls
// further behind with every frame, and a click waits for them all.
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
        await page.goto(`${base}/c64/gauntlet/${name}.html`, { waitUntil: 'load' });
        await clock.hold();
        const say = sel => page.locator(sel).innerText();
        // a chamber on the screen, open, with the page's time held
        const chamber = async scene => {
          const el = page.locator(`[data-scene="${scene}"]`);
          await el.scrollIntoViewIfNeeded();
          await until(clock, async () => { await page.waitForTimeout(20); return await el.getAttribute('data-ready') !== null; }, 60000, scene + ' opens');
          return { el, said: () => el.locator('.gs-say').innerText(), press: text => el.getByRole('button', { name: text, exact: true }).click(), st: f => page.evaluate(([s, src]) => (0, eval)('(' + src + ')')(GauntletScenes[s].view.st, GauntletNames), [scene, f.toString()]) };
        };
        const done = async () => {
          const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          assert(wide <= 0, name + ' is wider than the screen by ' + wide + at);
          assert.deepStrictEqual(errors, [], name + at);
          await page.close();
        };
        return { page, clock, say, chamber, done };
      };
      const until = async (clock, f, ms, what) => assert(await clock.until(f, ms), what + at);
      // a canvas shows more than three different pictures: looked at once a step of the page's time, since
      // the kit's pictures() looks for a set real time, in which a slow machine fits too few looks
      const moves = async (clock, canvas, what) => {
        const seen = new Set();
        await until(clock, async () => seen.add(await canvas.evaluate(c => {
          const d = new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer);
          let h = 0;
          for (let i = 0; i < d.length; i++) h = Math.imul(h, 31) + d[i] | 0;
          return h;
        })).size > 3, 3000, what);
      };

      { // How it works
        const { page, clock, chamber, done } = await visit('mechanics');
        for (const s of ['idle', 'floor']) await chamber(s);
        for (const s of ['habits', 'maze']) { const c = await chamber(s); await moves(clock, c.el.locator('canvas').first(), s + ' moves'); }
        const c = await chamber('habits');
        await c.press('Lobber');
        assert((await c.st(st => st.monsters().map(m => m.kind))).every(k => k === 3), 'the Lobber button brings lobbers' + at);
        const f = await chamber('floor');
        // walk to the key: press the picture where it lies, and hold
        await f.el.locator('canvas').first().evaluate(cv => { const r = cv.getBoundingClientRect(); cv.setPointerCapture = () => {}; cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: r.left + r.width * 3.5 / 16, clientY: r.top + r.height * 1.5 / 10, pointerId: 1, bubbles: true })); });
        await until(clock, () => f.st((st, N) => st.M[N.keys_held] === 1), 8000, 'the hero walks to where the picture is held, and takes the key');
        await page.locator('#gh-bar').scrollIntoViewIfNeeded();
        await page.locator('#gh-bar button[data-task="break"]').click();
        const said = () => page.locator('.gh-four .gs-say').allInnerTexts();
        for (let i = 0; i < 4; i++) {              // each runs while it is on the screen: one under the other on a phone
          await page.locator('.gh-four .gs-pic').nth(i).scrollIntoViewIfNeeded();
          await until(clock, async () => (await said())[i].startsWith('Done'), 15000, 'all four break the generator');
        }
        assert.deepStrictEqual((await said()).map(t => t.match(/\d/)[0]), ['2', '3', '2', '3']);
        await done();
      }
      { // Discoveries
        const { page, clock, chamber, say, done } = await visit('discoveries');
        const p = await chamber('poison');
        await until(clock, async () => (await p.said()).includes('FF'), 12000, 'the Warrior drinks and his health wraps round');
        const d = await chamber('price');
        await until(clock, async () => (await d.said()).includes('8,000'), 12000, 'two shots and a potion score 8,000');
        const g = await chamber('ghosts'), pic = g.el.locator('canvas').first();
        await until(clock, () => g.st(st => !st.count()), 8000, 'the ghost on its way arrives');
        { const b = await pic.boundingBox(); await pic.click({ position: { x: b.width / 6, y: b.height / 6 } }); }
        await until(clock, () => g.st(st => st.toll[7] === 30), 8000, 'a ghost sent down and right costs 30');
        for (const s of ['points', 'armour', 'pays', 'blast', 'late', 'blows', 'seam']) await chamber(s);
        const b = await chamber('blast');
        await until(clock, async () => (await b.said()).endsWith('left: 0'), 12000, 'the generator sets off a blast');
        await page.locator('#gd-die').click();
        await until(clock, async () => (await say('#gd-said')).startsWith('A roll of'), 4000, 'the die falls');
        await done();
      }
      { // Graphics
        const { page, clock, chamber, say, done } = await visit('graphics');
        const c = await chamber('layers');
        await c.press('Font changes');
        assert((await clock.until(async () => (await c.said()).includes('held still'), 1000)), 'the font holds still' + at);
        await page.locator('#gx-title').scrollIntoViewIfNeeded();
        await moves(clock, page.locator('#gx-title'), 'the title\'s colours roll');
        const pic = page.locator('#gx-glovepic');
        await pic.scrollIntoViewIfNeeded();
        for (const [fx, fy, who] of [[0.2, 0.2, 'Thor'], [0.8, 0.2, 'Questor'], [0.8, 0.8, 'Merlin'], [0.2, 0.8, 'Thyra']]) { const b = await pic.boundingBox(); await pic.click({ position: { x: b.width * fx, y: b.height * fy } }); assert((await say('#gx-glovesay')).includes(who), 'the glove there takes ' + who + at); }
        await done();
      }
      { // Levels
        const { page, clock, say, done } = await visit('levels');
        await until(clock, () => page.evaluate(() => !!(window.GauntletLevels && GauntletLevels.run)), 20000, 'the levels load');
        await page.locator('#gl-grid').scrollIntoViewIfNeeded();
        await page.locator('#gl-grid button').nth(3).click();
        assert.strictEqual(await page.locator('#gl-sel').inputValue(), '3', 'the gallery picks a maze' + at);
        await page.locator('#gl-play').click();
        await until(clock, async () => { const [a, b] = (await say('#gl-n')).match(/\d+/g).map(Number); return a > 4 && a < b; }, 2000, 'the file builds the maze');
        await page.locator('#gl-down10').click();
        assert.strictEqual(await page.locator('#gl-run > div').count(), 11, 'the run goes down ten' + at);
        assert.deepStrictEqual(await page.locator('#gl-run > div').evaluateAll(d => d.slice(0, 7).map(e => +e.dataset.file)), [1, 2, 3, 4, 5, 6, 7]);
        await done();
      }
      { // Controls
        const { page, clock, chamber, say, done } = await visit('controls');
        const c = await chamber('controls');
        await until(clock, () => c.st(st => st.used[0] > 0), 4000, 'Space, held at the start, uses a potion');
        await page.getByRole('button', { name: 'Let go of everything' }).click();
        await page.getByRole('button', { name: 'Joystick 1 up', exact: true }).last().click();
        assert((await say('#gk-says')).includes('Keys that look pressed: 8'), 'joystick 1 up looks like eight keys' + at);
        await page.getByRole('button', { name: 'Fire and Space' }).click();
        assert(!(await say('#gk-says')).includes('uses a potion'), 'with fire held Space uses none' + at);
        await done();
      }
      { // Music: each player's button starts it, and the pictures start the effects
        const { page, clock, done } = await visit('music');
        await page.locator('#gm-grid button').nth(6).click();
        await until(clock, () => page.evaluate(() => document.querySelectorAll('#gm-grid button')[6].getAttribute('aria-pressed') === 'true'), 5000, 'the exit\'s sound plays');
        await page.locator('#gx-tuned [data-tune="1"]').click();
        await until(clock, () => page.evaluate(() => [...document.querySelectorAll('#gx-tuned [data-row="freq"]')].some(e => /\d/.test(e.textContent))), 8000, 'the tune in tune plays');
        await done();
      }
      await context.close();
    }
    console.log('ok: the demonstrations open, move and answer, wide and on a phone');
  } finally { await stop(); }
})().catch(e => { console.error(e); process.exit(1); });
