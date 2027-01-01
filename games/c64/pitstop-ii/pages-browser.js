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
    // on the screen, and told so: a widget starts when its IntersectionObserver calls back, which takes real
    // time that the page's clock does not count, so this waits for a call of its own, made after the widget's
    const show = async (id) => {
      const el = page.locator('#' + id); await el.scrollIntoViewIfNeeded();
      await el.evaluate((e) => new Promise((done) => { const o = new IntersectionObserver((l) => { if (l.some((x) => x.isIntersecting)) { o.disconnect(); done(); } }); o.observe(e); })); await clock.run(100);
    };
    const hold = async (id, ms, then) => {                 // a button held down for ms of the page's time
      const b = page.locator('#' + id); await show(id);
      await b.dispatchEvent('pointerdown'); await clock.run(ms); const seen = then && await then(); await b.dispatchEvent('pointerup'); return seen;
    };
    const drawn = async () => {
      for (const id of await page.$$eval('main canvas.ps2-cv', (l) => l.map((c) => c.id))) {
        await show(id);
        assert(await page.locator('#' + id).evaluate(colours) > 1, `#${id} is drawn`);
      }
    };

    await open('how-it-works', 'ps2-units');
    await drawn();
    await hold('ps2-pump', 23 * 16 * 1000 / 60 + 900);     // from 52 units past the 74 the tank holds
    assert(parseInt(await say('ps2-units'), 10) < 10, 'the tank empties when it overflows');

    await show('ps2-ram'); await page.click('#ps2-ramgo');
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
    const go = page.locator('#ps2-go'); await show('ps2-go'); await go.dispatchEvent('pointerdown');
    for (let i = 0; i < 200 && !change; i++) { await clock.run(100); const n = await note(); if (n[2] !== last[2]) change = [last, n]; last = n; }
    assert(change && change[1][2] === 'second' && +change[1][1] >= 96 && +change[1][0] < +change[0][0], 'the note drops at 96 mph');
    await go.dispatchEvent('pointerup');

    // every tyre can be worn, and its colour shows on that wheel of the car: purple, the third stage
    await open('how-it-works', 'ps2-units'); await show('ps2-kerb');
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
    // a man follows the pointer and is drawn wherever it goes, between two dots of the picture too
    const yard = page.locator('#ps2-yard'); await show('ps2-yard');
    const blues = () => yard.evaluate((cv) => { let n = 0, x = 0, y = 0; new Uint32Array(cv.getContext('2d').getImageData(0, 0, 304, 88).data.buffer).forEach((c, i) => { if (c === Pit2.RGB[14] >>> 0) { n++; x += i % 304; y += i / 304 | 0; } }); return { n, x: x / n, y: y / n }; });
    assert(await clock.until(async () => (await blues()).x > 255, 20000, null, 100), 'the man in blue walks to the stack by himself');
    const box = await yard.boundingBox(), to = (x, y) => page.mouse.move(box.x + x * box.width / 304, box.y + y * box.height / 88), at = await blues();
    await to(at.x + 0.3, at.y + 0.7); await page.mouse.down(); await to(140.4, 33.3); const seen = [];
    for (let i = 0; i < 25; i++) { await clock.run(100); seen.push((await blues()).n); }
    assert(Math.min(...seen) > 10, 'the man in blue stays in the picture as he is dragged: ' + seen);
    assert((await blues()).x < 160, 'and he goes where he is dragged'); await page.mouse.up();

    // into the pits at the same slow pace: a black picture line by line, twelve more, then the pits line by line
    await show('ps2-in'); await page.click('#ps2-in');
    const line = () => page.locator('#ps2-line').evaluate((e) => +e.value), top = () => page.locator('#ps2-beam').evaluate((cv) => new Set(new Uint32Array(cv.getContext('2d').getImageData(0, 0, 304, 86).data.buffer)).size);
    await clock.run(2000); assert(await line() > 10 && await line() < 30, 'the line comes down the black half as slowly as before');
    assert.match(await say('ps2-now'), /black picture 1 of 13/); assert(await top() <= 3, 'nothing but black above the line');
    await clock.run(7200); assert.match(await say('ps2-now'), /clock and the fuel/);
    assert(await clock.until(async () => /in the pits/.test(await say('ps2-now')), 12000, null, 100), 'the pits follow');
    await clock.run(5000); assert(await line() > 30 && await line() < 70, 'and are drawn line by line too'); assert(await top() > 5, 'the pits are in the picture');
    await page.click('#ps2-in'); await clock.run(1000); assert.match(await say('ps2-now'), /black picture 1 of 9/);

    await open('opponents', 'ps2-duelsay');
    await drawn();
    for (const id of ['ps2-who1', 'ps2-who2', 'ps2-who3']) assert(await page.evaluate((i) => { const c = document.getElementById(i); return new Set(new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer)).size; }, id) > 1, id + ' is drawn');
    await show('ps2-drones'); assert(await clock.until(async () => /all crossing to the left/.test(await say('ps2-dronesay')), 12000, null, 100), 'the traffic weaves');
    await page.locator('#ps2-drones').focus(); await page.keyboard.press('ArrowDown'); assert(await clock.until(async () => /You knocked the/.test(await say('ps2-dronesay')), 20000, null, 100), 'and can be knocked');
    await page.locator('#ps2-leanlevel').selectOption('Pro'); await show('ps2-lean');
    assert(await clock.until(async () => /^Its rear right tyre has burst/.test(await say('ps2-leansay')), 12000, null, 100), 'left to itself, the demonstration bursts its tyre');
    await page.locator('#ps2-itstyre').selectOption('black'); await page.locator('#ps2-lean').focus(); await clock.run(100); assert.match(await say('ps2-leansay'), /rear right tyre is black/);
    for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowUp');
    assert(await clock.until(async () => /^Both tyres/.test(await say('ps2-leansay')), 12000, null, 100), 'new tyres burst together');
    const map = page.locator('#ps2-map'); await show('ps2-map'); await map.focus();
    for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowUp'); await clock.run(200); assert.match(await say('ps2-mapsay'), /your car.*on the left half, so it takes the right half/);
    for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowLeft'); await clock.run(200); assert.match(await say('ps2-mapsay'), /No car is near|the green car/, 'too far behind to count');
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight'); await clock.run(200); assert.match(await say('ps2-mapsay'), /your car, which is behind it/);
    await show('ps2-sit'); await clock.run(12000);
    const knocks = async () => +await say('ps2-dhit'); const tailed = await knocks(); assert(tailed >= 4, 'followed, it keeps hitting the traffic: ' + tailed);
    await page.click('#ps2-back'); await clock.run(12000); assert(await knocks() < tailed, 'left alone it hits it less');
    await page.locator('#ps2-pfuel').fill('50'); await page.locator('#ps2-ptyre').fill('0'); await show('ps2-lane'); await clock.run(200); assert.match(await say('ps2-lanesay'), /^It drives on/);
    await page.locator('#ps2-ptyre').fill('4'); await clock.run(100); assert.match(await say('ps2-lanesay'), /into the pits: a cyan tyre/); await page.locator('#ps2-ptyre').fill('3'); await page.locator('#ps2-pfuel').fill('35'); await clock.run(100); assert.match(await say('ps2-lanesay'), /into the pits: 35 units/);

    await open('levels', 'ps2-mph');
    await drawn();
    assert.deepEqual(errors, [], 'no errors on the pages');
    console.log("ok: Pitstop II's pages");
  } finally { await stop(); }
})().catch((e) => { console.error(e); process.exit(1); });
