'use strict';
// Drives the demonstrations on How it works, Levels, Discoveries, Controls and Graphics in Chromium,
// wide and on a phone: each draws and moves, and its controls do what they say. What each shows is
// held to the game in node (test_pages.js). Watched in the scenes' own frames, so a slow machine
// passes too. No errors.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const phone of [false, true]) {
      const context = await browser.newContext(phone ? { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 1000 } });
      const page = await context.newPage(), errors = watchErrors(page, base), at = phone ? ' on a phone' : '';
      const until = async (f, what) => { for (let i = 0; i < 900; i++) { if (await f()) return; await page.waitForTimeout(100); } assert.fail(what + at); };
      const ask = (id, f, a) => page.evaluate(([i, src, v]) => { const A = document.getElementById(i)._dm; return A && A.s ? (0, eval)('(' + src + ')')(A, v) : null; }, [id, f.toString(), a]);
      const press = async (id, name) => page.locator('#' + id).getByRole('button', { name, exact: true }).click();
      const read = id => page.locator('#' + id + ' .dm-read').textContent();
      const picture = id => page.locator('#' + id + ' canvas.dm-cv').evaluate(cv => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let h = 0; for (let i = 0; i < d.length; i += 16) h = (h * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2]) | 0; return h; });
      const open = async (file, ids) => {
        await page.goto(`${base}/c64/delta/${file}`, { waitUntil: 'load' });
        await until(() => page.evaluate(i => !!document.getElementById(i)._dm, ids[0]), file + ' starts its demonstrations');
        for (const id of ids) {
          await page.locator('#' + id + ' canvas.dm-cv').scrollIntoViewIfNeeded();
          await until(async () => await ask(id, A => !A.wind && A.ticks > 5), id + ' runs');
          const seen = new Set();
          await until(async () => { seen.add(await picture(id)); return seen.size > 2; }, id + ' moves');
        }
        const over = await page.evaluate(() => [...document.querySelectorAll('.dm *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length);
        assert.strictEqual(over, 0, file + ': parts of the demonstrations stick out of the screen' + at);
      };
      const show = id => page.locator('#' + id + ' canvas.dm-cv').scrollIntoViewIfNeeded();

      await open('how-it-works.html', ['dm-shop', 'dm-weapons', 'dm-wave', 'dm-hits', 'dm-fire', 'dm-shots', 'dm-cells']);
      if (!phone) {
        await show('dm-shop'); await press('dm-shop', '7');
        await until(async () => /Icon 7, shield, bought for 7 credits/.test(await read('dm-shop')), 'seven credits buy the shield');
        await press('dm-shop', '0');
        await until(async () => /The ship is lost/.test(await read('dm-shop')), 'no credits, and an icon takes the ship');
        await show('dm-weapons');
        const slow = page.locator('#dm-weapons .dm-weap button').nth(5);
        await slow.click(); assert.strictEqual(await ask('dm-weapons', A => A.s.M[0x0F05]), 1, 'the slow-down is on');
        for (let i = 0; i < 3; i++) await press('dm-weapons', 'Skip 30 seconds');
        await until(async () => /slow-down has worn off/.test(await read('dm-weapons')), 'and wears off');
        await show('dm-wave');
        const before = await ask('dm-wave', A => [...A.s.M.slice(0xAB00 + 8 * 0x67, 0xAB08 + 8 * 0x67)].join());
        await page.getByRole('button', { name: 'Path, the next value' }).click();
        assert.notStrictEqual(await ask('dm-wave', A => [...A.s.M.slice(0xAB00 + 8 * 0x67, 0xAB08 + 8 * 0x67)].join()), before, 'the wave\'s record is changed');
        await show('dm-fire'); await press('dm-fire', 'Own the orbiter');
        await until(async () => await ask('dm-fire', A => A.s.M[0x0F71]) === 0 && /Without the orbiter/.test(await read('dm-fire')), 'without the orbiter, no bombs');
        await show('dm-shop'); await page.locator('#dm-shop canvas.dm-cv').focus(); await page.keyboard.down('ArrowDown');
        const y = await ask('dm-shop', A => A.s.M[0x40]);
        await until(async () => await ask('dm-shop', A => A.s.M[0x40]) > y || await ask('dm-shop', A => A.s.M[0x40]) === 0xDE, 'the arrows fly the ship'); await page.keyboard.up('ArrowDown');
      }
      await open('levels.html', ['dm-scenery', 'dm-ending']);
      await page.locator('#stageStrip button').nth(19).click();
      assert.match(await page.locator('#stageOut').textContent(), /Stage 20: ENTERING SUN OF DREAMS/);
      await until(async () => /Stage 20 /.test(await page.locator('#wvGroup').textContent()), 'the wave player follows the stage' + at);
      await page.locator('#stageStrip button').nth(28).click();
      await until(async () => /Stage 29 /.test(await page.locator('#wvGroup').textContent()) && await page.locator('#wvList button').count() === 18, 'stage 29 has its waves' + at);
      await open('discoveries.html', ['dm-random', 'dm-leader', 'dm-costs', 'dm-aim', 'dm-crash']);
      if (!phone) {
        await show('dm-costs'); await until(async () => /a credit is gone/.test(await read('dm-costs')), 'a wave shot whole costs a credit');
        await show('dm-crash'); await press('dm-crash', '8×');
        await until(async () => /A real C64 stops here/.test(await read('dm-crash')), 'the recorded game crashes');
        await page.locator('#wordPick select').nth(2).selectOption({ index: 0 });
      }
      await open('controls.html', ['dm-steps', 'dm-attract']);
      await show('dm-steps');
      // pressed while the ship is on its way from the demonstration's own tap, then while it is still
      await page.evaluate(() => new Promise(done => {
        const box = document.getElementById('dm-steps'), A = box._dm, tap = [...box.querySelectorAll('button')].find(b => b.textContent === 'Tap down');
        (function look() { if (A.moving && A.took > 0) { A.frames = 0; tap.click(); done(); } else requestAnimationFrame(look); })();
      }));
      const still = () => ask('dm-steps', A => !A.tap && !A.moving && A.frames > 0), row = () => ask('dm-steps', A => A.s.M[A.s.V.Y]);
      await until(still, 'a tap on the way ends'); assert.match(await read('dm-steps'), /moved 8 pixels, in 8 frames/, 'a tap on the way is eight pixels' + at);
      const from = await row(); await press('dm-steps', 'Tap up');
      await until(async () => await still() && await row() === from - 8, 'a tap is eight pixels');
      assert.match(await read('dm-steps'), /moved 8 pixels, in 8 frames/, 'and says so' + at);
      await page.goto(`${base}/c64/delta/graphics.html`, { waitUntil: 'load' });
      await page.locator('#frameCv').scrollIntoViewIfNeeded();
      await page.locator('#beamLine').fill('271');
      assert.match(await page.locator('#beamOut').textContent(), /: 3\d pictures drawn so far/);
      await until(async () => await page.locator('#enemyCards .card').count() === 22, 'the 22 enemies');
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(wide <= 0, 'the page is no wider than the screen' + at);
      assert.deepStrictEqual(errors, [], 'errors' + at);
      await context.close();
    }
    console.log('OK - the demonstrations run, wide and on a phone');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
