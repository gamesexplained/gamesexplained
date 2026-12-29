'use strict';
// Opens Dino Eggs' tabs in Chromium, wide and narrow, checks that every picture draws, and works the
// controls: a fire stops Dino Mom on level 0 and one does not on level 9, bites speed up the clock,
// a jump cages a hatchling or misses it, a hatchling stops following across a gap, a hundred
// boulders are counted, the leg names the instruction under the pointer, and a new cliff is another.
const assert = require('assert');
const { start, watchErrors, pageClock } = require('../../../kit/scripts/play_browser.js');
const PAGES = {
  'index.html': ['.dino-shots img'], 'controls.html': ['.dino-tab tr'],
  'how-it-works.html': ['canvas#dino-mom', 'canvas#dino-footcv', 'canvas#dino-clock', 'canvas#dino-cage', 'canvas#dino-follow', 'canvas#dino-rock', 'canvas#dino-spider'],
  'discoveries.html': ['canvas#dino-leg', '#dino-src', 'canvas#dino-leave', 'canvas#dino-rocks', 'canvas#dino-ram'],
  'levels.html': ['canvas#dino-map', '#dino-key canvas', '#dino-diff tr', '#dino-skies canvas'],
  'graphics.html': ['#dino-cast canvas', 'canvas#dino-flame', 'canvas#dino-slab', 'img.dino-cv'],
  'music.html': ['#dino-tunes button', '#dino-sfx button'],
};
(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    for (const width of [1100, 390]) for (const [file, wants] of Object.entries(PAGES)) {
      const page = await browser.newPage({ viewport: { width, height: 900 } }), errors = []; watchErrors(page, base, errors);
      const clock = await pageClock(page);
      await page.goto(`${base}/c64/dino-eggs/${file}`, { waitUntil: 'load' });
      const text = (s) => page.locator(s).textContent(), until = (s, re, ms, at) => clock.until(async () => re.test(await text(s)), ms, page.locator(at));
      for (const sel of wants) {
        const loc = page.locator(sel).first(); await loc.waitFor(); await loc.scrollIntoViewIfNeeded(); await clock.until(async () => true, 100, loc);
        if (sel.includes('canvas')) assert.ok(await clock.until(() => loc.evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 60) n++; return n / (d.length / 4) > 0.01; }), 5000, loc), `${file}: ${sel} is blank at ${width}`);
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${file} is wider than the window at ${width}`);
      if (file === 'how-it-works.html') {
        await page.locator('#dino-mom').scrollIntoViewIfNeeded(); await page.selectOption('#dino-mlev', '0'); await page.click('#dino-light');
        assert.ok(await until('#dino-momsay', /1 fire burns\. Dino Mom's timer stands still/, 5000, '#dino-mom'), 'a fire does not stop the timer');
        await page.selectOption('#dino-mlev', '9'); await page.click('#dino-light');
        assert.ok(await until('#dino-momsay', /One fire does not stop her on level 9/, 5000, '#dino-mom'), 'level 9 is stopped by one fire');
        await page.locator('#dino-footcv').scrollIntoViewIfNeeded(); await page.locator('#dino-footx').fill('0'); await page.click('#dino-stamp'); assert.ok(await until('#dino-footsay', /Missed\. None of the 29/, 9000, '#dino-footcv'), 'the foot misses at the edge');
        await page.locator('#dino-clock').scrollIntoViewIfNeeded(); await page.click('#dino-bite');
        assert.ok(await until('#dino-clocksay', /One bite\. The clock loses 1 % every 4 turns/, 5000, '#dino-clock'), 'the first bite');
        // one click: a third bite would take the clock past this speed before it is read
        await page.click('#dino-bite'); assert.ok(await until('#dino-clocksay', /2 bites\. The clock loses 1 % every 2 turns/, 5000, '#dino-clock'), 'the second bite');
        await page.locator('#dino-cage').scrollIntoViewIfNeeded(); await page.click('#dino-jump'); assert.ok(await until('#dino-cagesay', /Caught/, 5000, '#dino-cage'), 'a jump from 8 pixels');
        await page.locator('#dino-dist').fill('2'); await page.click('#dino-jump'); assert.ok(await until('#dino-cagesay', /Contaminated/, 5000, '#dino-cage'), 'a jump from 2 pixels');
        const f = page.locator('#dino-follow'); await f.scrollIntoViewIfNeeded(); assert.ok(await until('#dino-followsay', /unbroken|reached/, 5000, '#dino-follow'));
        const b = await f.boundingBox(); await f.click({ position: { x: b.width * 0.9, y: b.height * 0.4 } }); assert.ok(await until('#dino-followsay', /gap/, 5000, '#dino-follow'), 'the gap');
        await page.locator('#dino-push100').scrollIntoViewIfNeeded(); await page.selectOption('#dino-wood', '1'); await page.click('#dino-push100');
        assert.strictEqual(await page.locator('#dino-tally tr').evaluateAll((r) => r.slice(1).reduce((a, t) => a + parseInt(t.cells[1].textContent, 10), 0)), 100);
        await page.locator('#dino-spider').scrollIntoViewIfNeeded(); await page.selectOption('#dino-slev', '3'); await page.click('#dino-again');
        assert.ok(await until('#dino-spidersay', /has the hatchling/, 20000, '#dino-spider'), 'the spider does not take the hatchling');
        await page.click('#dino-cut'); assert.ok(await until('#dino-spidersay', /thread is cut/, 5000, '#dino-spider'), 'the thread is not cut');
      }
      if (file === 'discoveries.html') {
        const was = await text('#dino-legsay'); assert.match(was, /This is \$0[CDE]/); await page.locator('#dino-leg').focus(); for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowUp'); assert.notStrictEqual(await text('#dino-legsay'), was);
        assert.match(await text('#dino-src'), /DROPPED LDA BABIX,X/); await page.click('#dino-pts-up'); await page.click('#dino-pts-dn'); await page.click('#dino-pts-dn'); await page.click('#dino-pts-end'); assert.match(await text('#dino-ptsay'), /192 points\. The game is over, although/); await page.click('#dino-pts-up'); await page.click('#dino-pts-end'); assert.match(await text('#dino-ptsay'), /4TH LIFE/);
        await page.locator('#dino-leave').scrollIntoViewIfNeeded(); await page.locator('#dino-left').fill('0'); await page.click('#dino-go'); assert.ok(await until('#dino-leavesay', /10 points of bonus/, 9000, '#dino-leave'), 'the bonus for a bare cliff');
        const pic = () => page.locator('#dino-rocks').evaluate((c) => c.toDataURL()), p0 = await pic(); await page.locator('#dino-ptr').fill('3000'); assert.notStrictEqual(await pic(), p0);
      }
      if (file === 'levels.html') { const pic = () => page.locator('#dino-map').evaluate((c) => c.toDataURL()), p0 = await pic(); await page.click('#dino-roll'); assert.notStrictEqual(await pic(), p0); await page.click('#dino-next'); assert.match(await text('#dino-mapsay'), /^Level 1:/); await page.locator('#dino-stage').fill('0'); assert.match(await text('#dino-mapsay'), /0 boulders, 0 eggs/); }
      if (file === 'graphics.html') { await page.locator('#dino-en').fill('1'); assert.match(await text('#dino-ensay'), /only smoke/); assert.strictEqual(await page.locator('#dino-cast figure').count(), 33); }
      assert.deepStrictEqual(errors, [], `${file}: errors at width ${width}`); await page.close();
    }
    console.log('OK - every Dino Eggs tab draws and its controls do what they say, wide and narrow');
  } finally { await stop(); }
})().catch((e) => { console.error(e.message); process.exit(1); });
