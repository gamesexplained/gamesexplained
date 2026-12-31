'use strict';
// Drives the six Skool Daze pages in Chromium at a desktop and a phone width: presses every button
// of every widget and checks what each one shows, that no page throws, and that nothing but the
// map is wider than the screen. node test_pages.js holds the data the pages carry; this holds the
// pages' own code that reads it.
const assert = require('assert');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

const lit = async (page, sel) => page.locator(sel).evaluate(cv => {
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 0) n++;
  return n;
});
const text = (page, sel) => page.locator(sel).innerText();

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  let failed = false;
  try {
    for (const width of [1200, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = watchErrors(page, base);
      const go = async (p, ready) => {
        await page.goto(`${base}/spectrum/skool-daze/${p}`, { waitUntil: 'load' });
        await page.waitForFunction(ready, null, { timeout: 15000 });
      };
      const press = async (sel, name) => {
        const b = page.locator(sel, { hasText: name }).first();
        await b.scrollIntoViewIfNeeded();
        await b.click();
      };
      // only the map may scroll sideways, inside its own box
      const fits = async (p) => {
        const w = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        assert(w <= 1, `${p} at ${width} px is ${w} px wider than the screen`);
      };

      // Overview
      await go('index.html', () => document.querySelectorAll('#history .ov-tab tr').length > 1);
      await fits('index.html');

      // How it works
      await go('how-it-works.html', () => document.querySelectorAll('#sd-reasons li').length === 16);
      assert.strictEqual(await page.locator('main section').first().getAttribute('id'), 'tape-load', 'the tape load is the first section of How it works');
      assert.strictEqual(await page.locator('#tl-snd').getAttribute('aria-pressed'), 'false', 'the tape load\'s sound starts off');
      await page.locator('#tl-go').click();
      await page.waitForTimeout(3000);
      assert(await lit(page, '#tl-cv') > 2000, 'the tape load draws the screen');
      assert.strictEqual(await page.locator('#sd-reasons .sd-why').count(), 16, 'each reason says what earns it');
      assert(await lit(page, '#sd-frame') > 10000, 'the skool drew');
      await page.locator('#sd-tt button').nth(1).click();
      const period = await text(page, '#sd-tt-out');
      assert.match(period, /^Period 2: lesson/);
      assert.doesNotMatch(period, /column \$|signal \$/, 'columns and signals are in decimal');
      await fits('how-it-works.html');
      if (width < 760) {   // on a phone the Contents button is off the text while the reader scrolls down (#1393)
        const shown = async (by, want) => {
          await page.evaluate(n => scrollBy({ top: n, behavior: 'instant' }), by);
          await page.waitForFunction(v => getComputedStyle(document.querySelector('.pagenav-btn')).visibility === v, want, { timeout: 5000 });
        };
        await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
        await shown(0, 'visible');
        await shown(1200, 'hidden');
        await shown(-200, 'visible');
      }

      // Sound
      await go('sound.html', () => document.querySelectorAll('#sd-fx button').length >= 8);
      await press('#sd-tunes button', 'Au clair');
      assert.match(await text(page, '#sd-tune-out'), /^Au clair de la lune, .*: \d+ notes/);
      await press('#sd-fx button', 'The bell');
      assert.match(await text(page, '#sd-fx-out'), /4,601 changes of the speaker in 2\.9 seconds/);
      for (const n of ['Lines', 'A step', 'A punch', 'A jump', 'A pellet', 'A shield', 'Knocked down']) await press('#sd-fx button', n);
      await fits('sound.html');

      // Discoveries
      await go('discoveries.html', () => document.querySelectorAll('#sd-story-pick button').length === 3 && document.querySelector('#sd-story-say').textContent.length > 20);
      for (const [name, says, lesson] of [['Mumps', /mumps/, /Angelface/], ['Einstein tells tales', /tell .*what you're up to/, /Einstein/],
        ['The pea-shooter', /pea-shooter with your name on it/, /Boy Wander/]]) {
        await press('#sd-story-pick button', name);
        assert.match(await text(page, '#sd-story-say'), says, name + ': the story is told');
        assert.match(await text(page, '#sd-story-cast'), lesson, name + ': its cast');
        const id = name === 'Mumps' ? 'mumps' : name === 'The pea-shooter' ? 'pea-shooter' : 'einstein';
        assert.match(await page.locator('#sd-story-img').getAttribute('src'), new RegExp('story-' + id + '\\.png$'));
      }
      for (const b of await page.locator('#sd-jump-pick button').all()) await b.click();
      await page.locator('#sd-term').scrollIntoViewIfNeeded();
      await page.locator('#sd-term').click();
      assert.match(await text(page, '#sd-creak-talk'), /WHAT HAPPENED IN THE YEAR THAT I WAS BORN/);
      assert.strictEqual(await page.locator('#sd-battles li.on').count(), 1, 'one battle is marked');
      for (const b of await page.locator('#sd-board-pick button').all()) await b.click();
      await press('#sd-board-pick button', 'Withit');
      assert.match(await text(page, '#sd-boards'), /THE GLASGOW/);
      await fits('discoveries.html');

      // Graphics
      await go('graphics.html', () => document.querySelectorAll('#sd-who button').length > 5);
      for (const b of await page.locator('#sd-who button').all()) {
        await b.scrollIntoViewIfNeeded(); await b.click();
        assert(await page.locator('#sd-stills button').count() > 0, (await b.innerText()) + ': its pictures');
      }
      await page.locator('#sd-who button', { hasText: 'Little boys' }).click();
      assert.match(await text(page, '#sd-stills'), /sitting on the floor/);
      await page.locator('#sd-stills button').first().click();
      await fits('graphics.html');

      // Map
      await go('levels.html', () => document.querySelectorAll('#sd-rooms tr').length === 3);
      assert.match(await text(page, '#sd-rooms'), /Head's study 0-7, outside the rooms \(room 7\) 8-15/);
      const before = await lit(page, '#sd-map');
      for (const layer of ['chairs', 'boards', 'cast']) {
        await page.locator(`[data-layer="${layer}"]`).click();
        assert.strictEqual(await page.locator(`[data-layer="${layer}"]`).getAttribute('aria-pressed'), 'true');
      }
      assert.match(await text(page, '#sd-map-out'), /Reading Room/);
      assert(await lit(page, '#sd-map') >= before, 'the layers drew');
      await fits('levels.html');

      // Play: the port starts and draws
      // the screen may be drawn through WebGL (the CRT), so its pixels are read from a screenshot
      await go('play.html', () => !!document.querySelector('#pl-cv'));
      await page.locator('#pl-cv').scrollIntoViewIfNeeded();
      await page.locator('button', { hasText: /^Start$/ }).click();
      await page.waitForTimeout(4000);
      assert(await page.evaluate(() => !!(window.SDPlay && window.SDPlay.rt)), 'the port started');
      const shot = (await page.locator('#pl-cv').screenshot()).toString('base64');
      const colours = await page.evaluate(async b64 => {
        const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const g = c.getContext('2d'); g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data, seen = new Set();
        for (let i = 0; i < d.length; i += 4) seen.add(d[i] >> 4 << 8 | d[i + 1] >> 4 << 4 | d[i + 2] >> 4);
        return seen.size;
      }, shot);
      assert(colours > 4, 'the Play tab drew the game (' + colours + ' colours)');
      if (width < 1200) {   // the Contents button steps aside while the screen is in its corner (#1063)
        const seen = () => page.locator('.pagenav-btn').evaluate(b => getComputedStyle(b).visibility);
        await page.locator('#pl-screen').evaluate(s => scrollBy(0, s.getBoundingClientRect().bottom - innerHeight + 20));
        await page.waitForTimeout(500);
        assert.strictEqual(await seen(), 'hidden', 'the Contents button stepped aside from the screen');
        await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
        await page.waitForTimeout(500);
        assert.strictEqual(await seen(), 'visible', 'the Contents button is back once the screen has gone');
      }

      assert.deepStrictEqual(errors, [], `errors at ${width} px`);
      console.log(`${width} px: every widget answered, no errors`);
      await page.close();
    }
  } catch (e) {
    console.log('FAIL: ' + e.message);
    failed = true;
  } finally {
    await stop();
  }
  if (failed) process.exit(1);
  console.log('ok');
})();
