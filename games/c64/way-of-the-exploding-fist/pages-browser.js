'use strict';
// Drives the demonstrations on How it works, Controls, Discoveries, Graphics, and Music and speech in
// Chromium, wide and on a phone: each stage starts as it scrolls into view and its picture moves; a blow
// from its ideal distance scores and one from too far misses; the stick, the keys and the turn's button move
// the fighter as they say; the computer answers; the back kick and the low kick win; the bull falls; the
// plank breaks; the judge's count is wrong where the page says so; every figure animates. No errors.
// Watched in the game's own frames, not in seconds, so a slow machine passes too.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const phone of [false, true]) {
      const context = await browser.newContext(phone ? { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 1000 } });
      const page = await context.newPage(), errors = watchErrors(page, base), at = phone ? ' on a phone' : '';
      const open = async tab => { await page.goto(`${base}/c64/way-of-the-exploding-fist/${tab}.html`, { waitUntil: 'load' }); };
      const until = async (f, what, n = 900) => { for (let i = 0; i < n; i++) { if (await f()) return; await page.waitForTimeout(100); } assert.fail(what + at); };
      const see = async id => { await page.locator('#' + id).scrollIntoViewIfNeeded(); await until(() => page.locator('#' + id).evaluate(e => e.dataset.ready === '1'), id + ' starts'); };
      const picture = sel => page.locator(sel).first().evaluate(cv => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2]) | 0; return h; });
      const moves = async (sel, what) => { await page.locator(sel).first().scrollIntoViewIfNeeded(); const a = await picture(sel); await until(async () => (await picture(sel)) !== a, what + ' moves'); };
      const narrow = async tab => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), tab + ' fits the screen' + at);
      const text = id => page.locator('#' + id).innerText();

      await open('mechanics'); await narrow('How it works');
      await see('ring'); await moves('#ring canvas', 'the ring');
      await page.selectOption('#ringBlow', '12');             // the middle kick, the fighters at its ideal distance
      await until(async () => { await page.locator('#ringGo').click(); return /close enough for a whole point/.test(await text('ringOut')); }, 'a middle kick scores a whole point');
      for (let i = 0; i < 6; i++) await page.locator('#ringFar').click();
      await until(async () => { await page.locator('#ringGo').click(); return /outside the range/.test(await text('ringOut')); }, 'and from six units farther it misses');
      await see('guard'); await until(async () => /[1-9] blocked/.test(await text('guardOut')), 'the block stops a blow');
      await see('think'); await until(async () => (await page.locator('#thinkSteps li.on').count()) === 1 && /It |To /.test(await text('thinkOut')), 'the computer says what it does');
      await page.locator('#ansBars').scrollIntoViewIfNeeded(); await page.selectOption('#ansBlow', '11');
      assert.match(await page.locator('.an-bar').nth(7).getAttribute('aria-label'), /plan 94%/, 'the 7th Dan plans' + at);
      const few = await page.locator('#atkFigs').innerText(); await page.locator('#atkDist').fill('40'); assert.notStrictEqual(await page.locator('#atkFigs').innerText(), few, 'the distance changes the attack' + at);

      await open('controls'); await narrow('Controls'); await see('dojo');
      await moves('#moveCards canvas', 'a card');
      if (!phone) {
        // pressed while the demonstration is in a kick of its own, which must not take the stick back
        await page.locator('#dojo canvas').focus(); await page.locator('#dojo').scrollIntoViewIfNeeded();
        await until(() => page.evaluate(() => !FistDojo.touched && FistDojo.st.acting(0) > 5), 'the demonstration is in a move'); await page.keyboard.down('ArrowDown');
        await until(async () => await page.evaluate(() => FistDojo.touched && FistDojo.st.move(0) === 4) && /Crouch/.test(await text('dojoOut')), 'the down arrow crouches'); await page.keyboard.up('ArrowDown');
      }
      await page.locator('.ct-move', { hasText: 'High kick' }).evaluate(b => new Promise(ok => { const go = () => { if (FistDojo.touched && !FistDojo.st.busy(0)) { b.click(); ok(); } else { FistDojo.user(); setTimeout(go, 100); } }; go(); }));
      await until(async () => /High kick, 800/.test(await text('dojoOut')), 'a card kicks');
      await see('spin'); await until(async () => /turned round/.test(await text('spinOut')), 'the turn'); await until(async () => /a spinning kick/.test(await text('spinOut')), 'the kick');
      await see('keysStage'); await page.locator('#board').scrollIntoViewIfNeeded();
      const x = () => page.evaluate(() => FistKeys.st.x(0));
      await until(() => page.evaluate(() => !FistKeys.st.busy(0)), 'he stands'); const x0 = await x();
      await page.locator('.ct-p1', { hasText: /^A$/ }).dispatchEvent('pointerdown', { pointerId: 1 }).catch(() => {});
      await until(async () => (await x()) !== x0 || (await page.evaluate(() => FistKeys.st.move(0))) !== 1, 'a key moves him');

      await open('discoveries'); await narrow('Discoveries');
      await see('bk'); await until(async () => +(await text('bkW')) >= 3, 'the back kick wins');
      await moves('#plankCv', 'the plank'); await see('lk'); await until(async () => +(await text('lkW')) >= 3, 'the low kick wins');
      await see('bullStage'); await until(async () => /Felled/.test(await text('bullOut')), 'the bull falls');
      assert.match(await text('jcOut'), /red 900[\s\S]*red fan[\s\S]*White should have won/, 'the judge counts wrong' + at);
      await page.locator('#floorBtns button').first().click(); await until(() => page.evaluate(() => FistFloor.at > 100), 'the floor plays');
      await page.locator('#ptGo').scrollIntoViewIfNeeded(); await page.locator('#ptGo').click(); assert.match(await text('ptOut'), /Opponent 2/);
      await see('clk'); await until(async () => +(await text('clkR')) > 1, 'the clock runs');

      await open('graphics'); await narrow('Graphics'); await moves('#cast canvas', 'the cast');
      await page.locator('#stepWhole').scrollIntoViewIfNeeded(); await page.locator('#stepNext').click(); assert.match(await text('stepHead'), /step \d+ of 11/, 'the flying kick in steps' + at);
      await see('mux'); assert.strictEqual(await page.evaluate(() => FistMux.uses().length) >= 18, true, 'eighteen uses of a sprite' + at);
      await page.locator('#muxBeam').click(); await until(async () => /Line \d+/.test(await text('muxOut')), 'the beam is slowed');
      await page.locator('#bdBtns button').nth(3).click(); await moves('#bdCv', 'the backdrop'); await moves('#judges canvas', 'the judge');
      await page.goto(`${base}/c64/way-of-the-exploding-fist/graphics.html?move=6#animations`); await until(async () => /High punch/.test(await text('stepHead')), 'a link opens its move');

      await open('music'); await narrow('Music and speech');
      await until(async () => (await page.locator('#music button').count()) > 4, 'the tune player'); const cents = await page.evaluate(() => [FistTuning.cents('ntsc'), FistTuning.cents('pal')]);
      assert.ok(cents[0].every(c => c < 0.6 && c > -5.5) && cents[1].every(c => c < -64 && c > -71), 'the notes are flat by what the page says' + at);
      await page.locator('#tnB').click(); await page.locator('#spFigs button').nth(1).click(); assert.match(await text('spCap'), /A hard hit.*790 bytes/);
      assert.deepStrictEqual(errors, [], 'errors' + at);
      await context.close();
    }
    console.log('OK - the demonstrations on five tabs, wide and on a phone');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
