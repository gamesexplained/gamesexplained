'use strict';
// Drives the demonstrations on Qix's How it works, Discoveries, Controls, Graphics and Music tabs in
// Chromium. Each draws its scene and moves; and each is played to the outcome its page promises: the
// handle uncovers the map, the Qix keeps to a level's rules, a line gives the reader the side without
// the Qix, a slow box pays double, one moment with fire up halves it, the unseen lines kill, the Qix
// jumps back, the Fuse catches the marker on level 11 alone, lives come back, two equal sticks cancel.
// The outcomes at a desktop's width, and every scene drawn and moving at a phone's, with no errors, on the pages' own clock (pageClock), so that a slow
// machine sees the same frames.
const assert = require('assert');
const { start, watchErrors, pageClock } = require('../../../kit/scripts/play_browser.js');
const TABS = {
  mechanics: ['w-map', 'w-qix', 'w-claim', 'w-foes', 'w-race', 'w-levels'],
  discoveries: ['w-tap', 'w-tunes', 'w-ghost', 'w-jump', 'w-fuse', 'w-split', 'w-lives', 'w-slip', 'w-memory', 'w-fx', 'w-crash'],
  controls: ['w-free', 'w-same', 'w-roll'],
  graphics: ['w-patterns', 'w-pictures', 'w-loading'],
  music: ['w-hum'],
};
const STILL = new Set(['w-fx']);                    // moves only when it is asked for a sound
(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 390]) for (const [tab, ids] of Object.entries(TABS)) {
      const page = await browser.newPage({ viewport: { width, height: 900 } }), errors = watchErrors(page, base), clock = await pageClock(page);
      await page.goto(`${base}/c64/qix/${tab}.html`, { waitUntil: 'load' });
      await page.waitForFunction(n => window.QixScenes && Object.keys(window.QixScenes).length === n, ids.length, { timeout: 60000 });
      await clock.hold();
      const cv = id => page.locator(`#${id} canvas.qs-c`).first();
      // a sum over a smaller copy of the picture, and the share of it that is lit
      const look = id => cv(id).evaluate(c => { const q = window.lookCopy = window.lookCopy || document.createElement('canvas'); q.width = 240; q.height = 150; const x = q.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, 240, 150); const d = x.getImageData(0, 0, 240, 150).data; let h = 0, lit = 0; for (let i = 0; i < d.length; i += 4) { const v = d[i] * 3 + d[i + 1] * 5 + d[i + 2]; if (v > 200) lit++; h = Math.imul(h, 31) + v | 0; } return { h, lit: lit / (d.length / 4) }; });
      const ask = (id, f, a) => page.evaluate(([id, f, a]) => new Function('w', 'a', 'return (' + f + ')(w, a)')(window.QixScenes[id], a), [id, f.toString(), a]);
      const press = (id, k, v) => page.locator(`#${id} [data-k="${k}"]` + (v === undefined ? '' : `[value="${v}"]`)).first().click();
      const text = (id, k) => page.locator(`#${id} [data-k="${k}"]`).first().textContent();
      const until = async (id, f, ms, what) => assert(await clock.until(f, ms, cv(id), 250), `${what}: ${tab} ${id} at width ${width}`);
      for (const id of ids) {
        await cv(id).scrollIntoViewIfNeeded(); await clock.run(100);
        await until(id, async () => (await look(id)).lit > 0.01, 6000, 'the scene is drawn');
        assert(await page.locator(`#${id} .load-late`).count() === 0, 'the text for a failure has gone');
        const seen = new Set();
        if (!STILL.has(id)) await until(id, async () => { seen.add((await look(id)).h); return seen.size > 2; }, 14000, 'the scene moves');
        if (width === 390) continue;                // the outcomes are the same at any width
        const point = async (x, y, down) => { const b = await cv(id).boundingBox(); await page.mouse.move(b.x + b.width * x, b.y + b.height * y); if (down) await page.mouse.down(); };
        if (id === 'w-map') { await point(0.3, 0.5, true); await clock.run(100); await page.mouse.up(); assert(Math.abs(await ask(id, w => w.split) - 93) < 6, 'the handle goes where it is dragged'); }
        if (id === 'w-qix') {
          await press(id, 'level', 1); await clock.run(6000); assert(+(await text(id, 'best')) <= 4, 'on level 1 the Qix never goes more than four steps');
          await press(id, 'level', 7); await until(id, async () => +(await text(id, 'best')) >= 12, 60000, 'on level 7 it runs on');
        }
        if (id === 'w-claim') { await press(id, 'go'); await until(id, async () => await ask(id, w => w.phase) === 'done', 30000, 'the claim is made'); const c = await ask(id, w => w.st.claim); assert(c > 40 && c < 60, 'a line across the middle takes half: ' + c);
          await press(id, 'cut', 'two'); await press(id, 'go'); await until(id, async () => /ends the level/.test(await text(id, 'say')), 30000, 'two Qix parted win the level'); }
        if (id === 'w-foes') for (const [mode, say] of [['chase', /On your line/], ['fuse', /Burning/], ['spritz', /A Spritz is walled in/]]) { await press(id, 'mode', mode); await until(id, async () => say.test(await text(id, 'say')), 20000, mode + ' does what it says'); }
        if (id === 'w-race') { await press(id, 'size', 'small'); await until(id, async () => (await text(id, 'rate0')) !== '-', 30000, 'both boxes are home'); const n = async k => +(await text(id, k)).replace(/,/g, ''); assert.strictEqual(await n('pts0'), 2 * await n('pts1'), 'the slow box pays double'); assert(await n('time0') > 1.5 * await n('time1'), 'and takes longer'); }
        if (id === 'w-levels') { await press(id, 'lv', 9); await clock.run(1500); assert.strictEqual(await ask(id, w => w.st.M[0xB7]), 9); }
        if (id === 'w-tap') await until(id, async () => /^[\d,]+$/.test(await text(id, 'pts')) && 2 * +(await text(id, 'pts')).replace(/,/g, '') === await ask(id, w => w.full), 30000, 'one moment with fire up halves the points');
        if (id === 'w-tunes') { await press(id, 'tune', 6); await clock.run(1500); assert.strictEqual(await ask(id, w => w.tune), 6); assert(await ask(id, w => w.playing), 'the tune plays'); assert(await ask(id, w => w.mu.tuneFrame() !== null)); await press(id, 'tune', 6); }
        if (id === 'w-ghost') { await press(id, 'again'); await until(id, async () => /Dead, with the Qix/.test(await text(id, 'say')), 30000, 'an unseen line kills'); }
        if (id === 'w-jump') { await press(id, 'again'); await until(id, async () => /Back eight steps/.test(await text(id, 'say')), 30000, 'the Qix jumps back'); }
        if (id === 'w-fuse') { await press(id, 'again'); await until(id, async () => /with a claim/.test(await text(id, 'say0')), 20000, 'level 10 gets home'); assert(/Caught/.test(await text(id, 'say1')), 'and level 11 is caught'); }
        if (id === 'w-split') { await press(id, 'splits', 2); await press(id, 'size', 'large'); await clock.run(200); assert(await ask(id, w => w.want > 3 * w.got), 'most of the bonus is lost'); }
        if (id === 'w-lives') { await until(id, async () => +(await text(id, 'lost')) >= 2 && +(await text(id, 'next').then(t => t.replace(',', ''))) > 50000, 20000, 'a life comes back'); assert.strictEqual(await text(id, 'left'), '5'); }
        if (id === 'w-slip') { await press(id, 'again'); await until(id, async () => /They part here/.test(await text(id, 'say')), 30000, 'the two plays part'); }
        if (id === 'w-memory') await until(id, async () => +(await text(id, 'over')).replace(/,/g, '') > 10000, 10000, 'the program is written over');
        if (id === 'w-fx') { const a = await look(id); await press(id, 'fx', 2); await clock.run(300); assert((await look(id)).h !== a.h, 'the effect plays'); }
        if (id === 'w-crash') await until(id, async () => await ask(id, w => w.down), 20000, 'the crash screen comes');
        if (id === 'w-same') { await press(id, 'again'); await until(id, async () => /reads neither/.test(await text(id, 'say')), 10000, 'two equal sticks cancel'); }
        if (id === 'w-roll') await until(id, async () => /keeps going/.test(await text(id, 'say')), 10000, 'a diagonal keeps the way');
        if (id === 'w-patterns') { await press(id, 'pat', 7); await clock.run(100); assert.strictEqual(await ask(id, w => w.pattern), 7); }
        if (id === 'w-pictures') { const a = await ask(id, w => w.bar); await press(id, 'bar', 'down'); await clock.run(100); assert.strictEqual(await ask(id, w => w.bar), (a + 1) % 3); await press(id, 'pic', 'title'); await clock.run(100); assert((await look(id)).lit > 0.1); }
        if (id === 'w-loading') { const all = new Set(); for (let i = 0; i < 4; i++) { all.add((await look(id)).h); await press(id, 'step', 1); await clock.run(60); } assert.strictEqual(all.size, 4, 'four pictures'); }
        if (id === 'w-hum') { assert.strictEqual(await page.locator('#qx-sid .qm-pat').count(), 10); await until(id, async () => await ask(id, w => w.runs) > 0, 40000, 'a long run is hummed'); }
      }
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${tab} fits a width of ${width}`);
      assert.deepStrictEqual(errors, []);
      await page.close(); console.log(`ok ${tab} at width ${width}`);
    }
  } finally { await stop(); }
})().catch(e => { console.log('FAIL: ' + (e.stack || e)); process.exit(1); });
