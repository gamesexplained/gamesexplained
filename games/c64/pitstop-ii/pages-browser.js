'use strict';
// Drives Pitstop II's pages in Chromium on the page's own clock and checks what each widget
// promises: the pumped tank empties at 75 units, a coasting car keeps its speed, the engine's note
// drops at a gear change, the Grand Circuit ends by its last race, a half goes black on the way to
// the pits, each of the four tyres wears and shows it on the car, and every picture is drawn, with no errors.
const assert = require('assert');
const { start, watchErrors, pageClock } = require('../../../kit/scripts/play_browser.js');

const colours = (cv) => new Set(new Uint32Array(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data.buffer)).size;
(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    const errors = [], seenAt = [], page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
    watchErrors(page, base, errors);
    const clock = await pageClock(page), say = (id) => page.textContent('#' + id);
    const open = async (name, ready) => {
      await page.clock.resume();
      await page.goto(`${base}/c64/pitstop-ii/${name}.html`, { waitUntil: 'load' });
      await page.waitForFunction((id) => document.getElementById(id).textContent !== '', ready, { timeout: 20000 });
      await clock.hold();
    };
    const hold = async (id, ms, then) => {                 // a button held down for ms of the page's time
      const b = page.locator('#' + id); await b.scrollIntoViewIfNeeded(); await clock.run(100);
      await b.dispatchEvent('pointerdown'); await clock.run(ms); const seen = then && await then(); await b.dispatchEvent('pointerup'); return seen;
    };
    const drawn = async () => {
      for (const id of await page.$$eval('main canvas.ps2-cv', (l) => l.map((c) => c.id))) {
        await page.locator('#' + id).scrollIntoViewIfNeeded(); await clock.run(100);
        assert(await page.locator('#' + id).evaluate(colours) > 1, `#${id} is drawn`);
      }
    };

    await open('how-it-works', 'ps2-units');
    await drawn();
    await hold('ps2-pump', 23 * 16 * 1000 / 60 + 900);     // from 52 units past the 74 the tank holds
    assert(parseInt(await say('ps2-units'), 10) < 10, 'the tank empties when it overflows');

    await page.locator('#ps2-ram').scrollIntoViewIfNeeded(); await clock.run(100); await page.click('#ps2-ramgo');
    assert(await clock.until(async () => /After: red 174, blue 186 mph/.test(await say('ps2-ramsay')), 5000, null, 100), 'at 210 and 150 the car in front leaves at 186 and the one behind at 174');

    await open('discoveries', 'ps2-csay');
    await drawn();
    const speed = async () => page.locator('#ps2-graph').evaluate(() => document.getElementById('ps2-csay').textContent);
    assert.match(await speed(), /^Hands off/, 'the car starts with nothing held');
    assert.match(await hold('ps2-brake', 3000, speed), /Braking/, 'the brake is on while it is held');
    await clock.run(500);
    assert.match(await speed(), /Standing still/, 'the brake stops the car');
    await page.click('#ps2-season');
    assert(await clock.until(async () => /in the final standings/.test(await say('ps2-champ')), 30000, page.locator('#ps2-final'), 500), 'six races lead to the final standings');
    assert.doesNotMatch(await say('ps2-champ'), /stands first/, 'the driver with the most points is not on top');

    await open('sound', 'ps2-gear');
    const note = async () => { const t = await say('ps2-gear'); return t.match(/^(\d+) Hz at (\d+) mph, in the sound of (\w+) gear/).slice(1); };
    let last = await note(), change = null;
    const go = page.locator('#ps2-go'); await go.scrollIntoViewIfNeeded(); await clock.run(100); await go.dispatchEvent('pointerdown');
    for (let i = 0; i < 200 && !change; i++) { await clock.run(100); const n = await note(); if (n[2] !== last[2]) change = [last, n]; last = n; }
    assert(change && change[1][2] === 'second' && +change[1][1] >= 96 && +change[1][0] < +change[0][0], 'the note drops at 96 mph');
    await go.dispatchEvent('pointerup');

    // every tyre can be worn, and its colour shows on that wheel of the car: purple, the third stage
    await open('how-it-works', 'ps2-units'); await page.locator('#ps2-kerb').scrollIntoViewIfNeeded();
    for (const [other, key, tyre, name] of [['away', 'ArrowLeft', 0, 'front left'], ['away', 'ArrowRight', 1, 'front right'], ['on the left', 'ArrowLeft', 2, 'rear left'], ['on the right', 'ArrowRight', 3, 'rear right']]) {
      await page.selectOption('#ps2-otherside', other); await page.click('#ps2-new'); await clock.run(50); await page.focus('#ps2-kerb'); for (let i = 0; i < 5; i++) await page.keyboard.press(key);
      const worn = () => page.evaluate((n) => {
        const cv = document.getElementById('ps2-kerb'), d = new Uint32Array(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data.buffer), purple = Pit2.RGB[4] >>> 0, at = [];
        d.forEach((c, i) => { if (c === purple) at.push([i % cv.width, i / cv.width | 0]); });
        return { shades: [...document.querySelectorAll('#ps2-tyres i')].map((e) => e.style.background), at };
      });
      assert(await clock.until(async () => (await worn()).at.length > 0, 6000, null, 100), 'the ' + name + ' tyre turns purple on the car');
      const w = await worn(); assert.deepStrictEqual(w.shades.map((x) => x !== 'rgb(0, 0, 0)'), [0, 1, 2, 3].map((x) => x === tyre), 'only the ' + name + ' tyre is worn: ' + w.shades);
      seenAt.push(w.at);
    }
    const mean = (l, k) => l.reduce((a, p) => a + p[k], 0) / l.length;
    assert(mean(seenAt[2], 1) > mean(seenAt[0], 1) && mean(seenAt[3], 1) > mean(seenAt[1], 1), 'the rear tyres are lower on the picture than the front ones');

    await open('graphics', 'ps2-now');
    await drawn();
    await page.locator('#ps2-in').scrollIntoViewIfNeeded(); await clock.run(100); await page.click('#ps2-in');
    const top = () => page.locator('#ps2-beam').evaluate((cv) => new Set(new Uint32Array(cv.getContext('2d').getImageData(0, 0, 304, 96).data.buffer)).size);
    assert(await clock.until(async () => await top() === 1, 400, null, 16), 'the half goes black');
    assert(await clock.until(async () => await top() > 5, 600, null, 50), 'and then shows the pits');

    await open('levels', 'ps2-mph');
    await drawn();
    assert.deepEqual(errors, [], 'no errors on the pages');
    console.log("ok: Pitstop II's pages");
  } finally { await stop(); }
})().catch((e) => { console.error(e); process.exit(1); });
