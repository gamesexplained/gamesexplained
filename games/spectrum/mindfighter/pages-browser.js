'use strict';
// Drives the Overview and the four Mindfighter pages that read the story (How it works,
// Discoveries, Maps, Graphics) in Chromium and checks what each widget shows, at a wide and a narrow width.
//   node games/spectrum/mindfighter/pages-browser.js [<site>] [--chromium <path>]
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

const pixels = async (page, sel) => {
  await page.locator(sel).scrollIntoViewIfNeeded(); await page.waitForTimeout(250);
  return page.locator(sel).evaluate(cv => Array.from(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data));
};
const lit = px => { let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] > 120) n++; return n; };
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const text = async (page, sel) => { await page.locator(sel).scrollIntoViewIfNeeded(); await page.waitForTimeout(100); return page.locator(sel).innerText(); };

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 380]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      watchErrors(page, base, errors);
      const go = async p => { await page.goto(`${base}/spectrum/mindfighter/${p}`, { waitUntil: 'load' }); await page.waitForTimeout(2500); };
      const fits = async p => assert(await page.evaluate(() => document.documentElement.scrollWidth) <= width, p + ' fits ' + width + ' pixels');

      // the Overview: its pictures and its table of the reviews beside the code
      await go('index.html');
      assert(await page.locator('#history .ov-tab tr').count() > 1, 'the Overview has its table');
      await fits('Overview');

      // How it works: a place's screen, the 48K's stand-in picture, BRIEF
      await go('how-it-works.html');
      assert.strictEqual(await page.locator('main section').first().getAttribute('id'), 'tape-load', 'the tape load is the first section of How it works');
      await page.locator('#tl-go').click();
      await page.waitForTimeout(3000);
      assert.match(await page.locator('#tl-stat').textContent(), /^0:0[1-9] of 0:4\d$/, 'the tape is loading');
      await page.locator('#tl-stop').click();
      const s1 = await pixels(page, '#mf-scr');
      assert(lit(s1) > 8000, 'the place screen drew');
      assert.match(await text(page, '#mf-scr-cap'), /Part 1, place 6 on the 48K: it asks for picture 4, which the 48K does not have in memory, so it shows picture 1/);
      // one place on both machines
      assert.match(await text(page, '#mf-cmp-cap'), /Part 2, place 54 asks for picture 10\. .* 67 places look like this on the 48K/);
      assert(!same(await pixels(page, '#mf-cmp48'), await pixels(page, '#mf-cmp128')), 'the two machines show different pictures');
      await page.locator('#mf-part').selectOption('2');
      await page.locator('#mf-place').selectOption('54');
      assert.match(await text(page, '#mf-scr-cap'), /place 54 on the 48K: it asks for picture 10, which the 48K does not have in memory, so it shows picture 1/);
      const s48 = await pixels(page, '#mf-scr');
      await page.locator('#mf-m128').click();
      assert.match(await text(page, '#mf-scr-cap'), /place 54 on the 128K: picture 10, from the 128K's extra pictures in bank 1/);
      assert(!same(await pixels(page, '#mf-scr'), s48), 'the 128K shows another picture');
      const sv = await pixels(page, '#mf-scr');
      await page.locator('#mf-brief').click();
      assert(lit(await pixels(page, '#mf-scr')) < lit(sv), 'BRIEF prints less');
      // the pictures: as stored is another picture than as drawn
      const drawn = await pixels(page, '#mf-pic');
      assert(lit(drawn) > 2000, 'picture 1 drew');
      await page.locator('#mf-stored').click();
      assert(!same(await pixels(page, '#mf-pic'), drawn), 'as stored differs from as drawn');
      // the text: place 1 of part 1 and its bytes
      assert.match(await text(page, '#mf-text'), /^The Viewpoint\./);
      assert.match(await text(page, '#mf-bytes'), /^\$BF\s*bold\s*\$67\s*The·\s*\$A9/, 'the first bytes: the bold mark, then tokens with their strings');
      // the words
      await page.locator('#mf-type').fill('get the knife');
      assert.match(await text(page, '#mf-words'), /GET··\s*verb 20\s*THE··\s*not a word\s*KNIFE\s*noun \d+\s*Phrase 1: verb 20 \(GET\), noun \d+ \(KNIFE\)\./);
      await page.locator('#mf-type').fill('examine the box then north');
      assert.match(await text(page, '#mf-words'), /Phrase 2: verb 2 \(NORTH\), a direction taken as the verb, noun 2 \(NORTH\)\./);
      // a turn: the entries of process 0 that a sentence matches
      assert.match(await text(page, '#mf-entries'), /Entry 36 \(verb 51 DRINK, noun 74 WATER\)[\s\S]*MESSAGE 154: "Robin drank the \[object\]\."[\s\S]*7 of the 40 entries of process 0 in part 1/);
      await page.locator('#mf-tline').fill('xyzzy');
      assert.match(await text(page, '#mf-entries'), /^Nothing understood/);
      await fits('How it works');

      // Discoveries: the question and WHY ME; three unreadable lines end the game
      await go('discoveries.html');
      assert.match(await text(page, '#q-log'), /Please consult the "Mindfighter" book and enter word \d+ from line \d+ on page \d+/);
      const say = async l => { await page.locator('#q-in').fill(l); await page.locator('#q-in').press('Enter'); };
      await say('why me');
      assert.match(await text(page, '#q-log'), /Entry 1: WHY ME clears the question/);
      await page.locator('#q-new').click();
      for (let i = 0; i < 3; i++) await say('xyzzy');
      assert.match(await text(page, '#q-log'), /Another game\?/);
      await page.locator('#q-new').click();
      await say('save');
      assert.match(await text(page, '#q-log'), /Sorry! You must enter the required word/);
      assert.match(await text(page, '#pn-ws'), /FRED {5}B/);
      assert.match(await text(page, '#tl-cap'), /every setting off\.$/);
      await page.locator('#tl-name').fill('fred');
      assert.match(await text(page, '#tl-cap'), /BRIEF on\.$/);
      assert.match(await text(page, '#signature'), /name "TGSWANV1\.0", length 512, start \$8C93/);
      // PLUGH: flag 175 from 50 by 20 a time, INFO's words with it
      assert.match(await text(page, '#pl-log'), /flag 175 is 50\.\)\s*> INFO\s*Robin was very weak\./);
      for (let i = 0; i < 3; i++) await page.locator('#pl-plugh').click();
      assert.match(await text(page, '#pl-log'), /flag 175 goes from 90 to 110\.\)\s*> INFO\s*Robin was tired\.$/);
      // the waits when nobody types
      assert.strictEqual(await page.locator('#tw-rows tr').count(), 11, 'eleven rows of waits');
      assert.match(await text(page, '#tw-rows tr:first-child'), /1\s*200\s*12,800\s*256\.0/);
      await fits('Discoveries');

      // Maps: the map, every described place, and the 48K's stand-ins
      await go('levels.html');
      assert.strictEqual(await page.locator('#mm-map svg a').count(), 45, 'the map of part 1 has 45 boxes');
      assert.match(await text(page, '#mm-count'), /45 places, 3 that no exit leads to/);
      await page.locator('#mm-part').selectOption('2');
      assert.match(await text(page, '#mm-count'), /36 places, 2 that no exit leads to/);
      await fits('Maps');
      assert.strictEqual(await page.locator('#mp-grid figure').count(), 45, 'part 1 has 45 places');
      await page.locator('#mp-part').selectOption('2');
      assert.strictEqual(await page.locator('#mp-grid figure').count(), 36, 'part 2 has 36 places');
      await page.locator('#mp-m48').click();
      assert.match(await text(page, '#mp-count'), /36 places, 35 of them showing picture 1/);
      assert(lit(await pixels(page, '#mp-grid figure:first-child canvas')) > 8000, 'a place drew');

      // Graphics: every picture, the icons' sentences, the font and the loading picture
      await go('graphics.html');
      assert.strictEqual(await page.locator('#gp-grid figure').count(), 15, 'fifteen pictures');
      const icon = async (col, row) => {
        const cv = page.locator('#gi-cv'); await cv.scrollIntoViewIfNeeded();
        const b = await cv.boundingBox();
        await page.mouse.click(b.x + (24 + 32 * col + 12) * b.width / 224, b.y + (row ? 44 : 16) * b.height / 64);
        return text(page, '#gi-out');
      };
      const i0 = await pixels(page, '#gi-cv');
      assert(lit(i0) > 1000, 'the icons drew');
      assert.strictEqual(await icon(2, 0), 'The sentence: verb 254 (SAVE), noun 252 (RAM).');
      assert.strictEqual(await icon(3, 1), 'The medium turns to TAPE.');
      assert.strictEqual(await icon(4, 0), 'The sentence: verb 253 (LOAD), noun 253 (TAPE).');
      assert.strictEqual(await icon(1, 1), 'The sentence: verb 247 (BRIEF).');
      assert(!same(await pixels(page, '#gi-cv'), i0), 'the BRIEF switch changed its picture');
      assert.strictEqual(await icon(1, 1), 'The sentence: verb 248 (VERBO).');
      assert(lit(await pixels(page, '#gf-cv')) > 1000, 'the font drew');
      assert(lit(await pixels(page, '#gl-cv')) > 5000, 'the loading picture drew');
      const caps = await page.locator('#gp-grid figcaption').evaluateAll(l => l.map(c => c.textContent));
      assert(!caps.some(c => /\b1 places\b/.test(c)), 'one place is one place');
      assert.match(caps[0], /^Picture 1 · .* 24 places\s*The Viewpoint, /, 'picture 1 names the places that ask for it: ' + JSON.stringify(caps[0]));
      await fits('Graphics');

      assert.deepStrictEqual(errors, [], 'no errors at ' + width + ' pixels');
      await page.close();
    }
    console.log('ok: the four pages, wide and narrow');
  } finally { await stop(); }
})().catch(e => { console.log('FAIL: ' + e.message); process.exit(1); });
