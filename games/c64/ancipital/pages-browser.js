'use strict';
// Drives Ancipital's pages in Chromium with real keys and checks what each one does.
// Play: the title from the loader's hand-over, fire to start, the help (H) and back, the bomb (B),
// on a wide and a narrow window, with no errors.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

const SCREEN = 0x0400, FROZEN = 0x5E56, LIVES = 0x5E6A;
// the screen's row as text: the game's screen codes 1-26 are A-Z, 32-63 as ASCII
const row = (M, r) => Array.from(M.slice(SCREEN + r * 40, SCREEN + r * 40 + 40), (c) => (c >= 1 && c <= 26 ? String.fromCharCode(c + 64) : c >= 32 && c < 64 ? String.fromCharCode(c) : ' ')).join('');
const lit = (px) => { let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] > 120) n++; return n; };

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 380]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      watchErrors(page, base, errors);
      await page.goto(`${base}/c64/ancipital/play.html`, { waitUntil: 'load' });
      await page.locator('#an-screen').scrollIntoViewIfNeeded();
      const state = () => page.evaluate(() => { const p = document.getElementById('an-screen').anPlay; return p ? { M: Array.from(p.M), passes: p.passes, frames: p.frames } : null; });
      const until = async (f, ms, what) => {
        for (let t = 0; t < ms; t += 250) { const s = await state(); if (s && f(s)) return s; await page.waitForTimeout(250); }
        assert.fail(`${what}, at width ${width}`);
      };
      const tap = async (key) => { await page.keyboard.down(key); await page.waitForTimeout(150); await page.keyboard.up(key); };

      // the title, from the loader's hand-over
      const title = await until((s) => [...Array(25).keys()].some((r) => row(s.M, r).includes('PRESS FIRE TO START')), 8000, 'the title shows PRESS FIRE TO START');
      assert.equal(title.passes, 0, 'no turn of play on the title');
      const px = await page.locator('#an-screen').evaluate((cv) => Array.from(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data));
      assert(lit(px) > 20000, 'the title drew on the canvas');

      // fire starts the game in the first room, FRUITFUL, with nine lives
      await tap('Space');
      const play = await until((s) => s.passes > 50, 8000, 'fire starts the game');
      assert(row(play.M, 2).includes('FRUITFUL'), 'the first room\'s wave is FRUITFUL');
      assert.equal(play.M[LIVES], 9, 'nine lives');

      // H: the action stops and the room's help shows; Enter goes back to the game
      await tap('KeyH');
      await until((s) => s.M[FROZEN] !== 0, 4000, 'H stops the action');
      const help = await until((s) => [...Array(25).keys()].some((r) => row(s.M, r).includes('APPLES TO OPEN WALLS')), 6000, 'the help for FRUITFUL shows');
      await tap('Enter');
      await until((s) => s.M[FROZEN] === 0 && s.passes > help.passes, 4000, 'a key leaves the help');

      // B: the body bomb costs a life
      await tap('KeyB');
      await until((s) => s.M[LIVES] === 8, 8000, 'the bomb costs a life');

      assert.deepStrictEqual(errors, [], `console errors at width ${width}`);
      await page.close();
    }
    console.log('OK - Play: the title, fire, the help and the bomb, wide and narrow');
  } finally {
    await stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
