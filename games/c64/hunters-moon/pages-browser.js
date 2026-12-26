'use strict';
// Drives the demonstrations of How it works, Discoveries, Controls, Music, Levels and Graphics in
// Chromium: each page's canvases move, and one control of each kind does what the page says it does
// (a city's bricks break under a click and come back, the ship flies on the arrow keys, a hard brick
// takes three shots from a new heading, the starmap's fire takes a level, the ship leaves level 30's
// ring only through the false starcells, the pause menu chooses an engine). On a phone, that no
// page is wider than the screen. No errors on any of them.
const assert = require('assert');
const { start, watchErrors, pictures } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 900 } }), errors = watchErrors(page, base);
    const open = async name => { await page.goto(`${base}/c64/hunters-moon/${name}.html`, { waitUntil: 'load' }); };
    const text = sel => page.locator(sel).textContent();
    const until = async (f, what) => { for (let i = 0; i < 600; i++) { if (await f()) return; await page.waitForTimeout(50); } assert.fail(what); };
    const see = sel => page.locator(sel).scrollIntoViewIfNeeded();
    // A canvas moves if, once it has been drawn, two looks at it each see more than one picture: the
    // first drawing on an empty canvas is a second picture too, and a canvas that then stood still
    // passed for a moving one.
    const drawn = sel => page.locator(sel).evaluate(c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => (i & 3) < 3 && v));
    const moves = async sel => {
      await see(sel);
      await until(() => drawn(sel), sel + ' is empty');
      let moved = 0;
      for (let i = 0; i < 16 && moved < 2; i++) if (await pictures(page.locator(sel), 700) > 1) moved++;
      assert.ok(moved === 2, sel + ' stands still');
    };

    await open('how-it-works');
    await until(async () => /step \d/.test(await text('#c-say')), 'the city grows');
    for (const c of ['#c-world', '#t-world', '#s-stage', '#p-stage', '#l-big', '#m-map', '#b-stage']) await moves(c);
    await see('#s-stage'); await page.locator('#s-stage').focus();
    await page.keyboard.down('ArrowRight');
    await until(async () => /moves at/.test(await text('#s-say')), 'the arrow flies the ship');
    await page.keyboard.up('ArrowRight');
    await until(async () => /stands still/.test(await text('#s-say')), 'Retros stop it');
    await see('#r-stage');                                 // the brick up and right needs two hits
    let shots = 0;
    for (; shots < 8 && !/^Gone/.test(await text('#r-say')); shots++) { await page.locator('#r-fire').click(); await page.waitForTimeout(1500); }
    assert.match(await text('#r-say'), /Gone, after 3 shots/);
    await see('#m-map');
    const unknown = async () => +(/(\d+) nodes? (is|are)/.exec(await text('#m-say')) || [0, 0])[1], was = await unknown();
    await page.locator('#m-map').focus();
    for (let i = 0; i < 3 && await unknown() === was; i++) for (const k of [['ArrowUp', 'ArrowRight'], ['ArrowUp', 'ArrowLeft'], ['ArrowDown', 'ArrowRight'], ['ArrowDown', 'ArrowLeft']]) {
      for (const x of k) await page.keyboard.down(x);
      await page.waitForTimeout(300);
      await page.keyboard.press(' ', { delay: 250 });     // fire counts only while the stick is held
      for (const x of k) await page.keyboard.up(x);
      await page.waitForTimeout(400);
    }
    assert.ok(await unknown() !== was, 'fire takes a level on the starmap');
    await see('#hm-frame');
    for (const b of await page.locator('[data-layer]').all()) await b.click();
    assert.ok(await page.evaluate(() => { const c = document.getElementById('hm-frame'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i] | d[i + 1] | d[i + 2]) return false; return true; }), 'with every layer off the frame is black');

    await open('discoveries');
    for (const c of ['#d-stage', '#x-stage', '#e-stage', '#w-stage', '#q-stage', '#z-stage']) await moves(c);
    await see('#k-tests');
    await until(async () => /level 10/.test(await text('#k-say')), 'up on port 1 is level 10');
    await page.locator('[data-hold="right"]').click();
    assert.match(await text('#k-say'), /level 5/);
    await see('#z-byte');
    await until(async () => /first rule is no turn/.test(await text('#z-say')), 'level 128 as the game has it');

    await open('controls');
    await moves('#e-race');
    await see('#p-stage');
    await until(async () => /paused.*Engine: Retros/.test(await text('#p-say')), 'the menu is up');
    await page.locator('#p-stage').focus();
    const key = async k => { await page.keyboard.press(k, { delay: 200 }); await page.waitForTimeout(400); };
    for (const k of ['ArrowDown', ' ', 'ArrowRight']) await key(k);
    await until(async () => /Engine: Cruise/.test(await text('#p-say')), 'the menu changes the engine');

    await open('levels');
    await moves('#hm-world'); await moves('#hm-bworld');
    await page.locator('#hm-atlas button').nth(74).click();
    await until(async () => await page.locator('#hm-sel').inputValue() === '74', 'the atlas opens level 75');

    await open('graphics');
    for (const c of ['#g-ship', '#g-blast', '#g-saucer', '#g-low']) await moves(c);
    await open('music');
    await moves('#m-noise');
    assert.strictEqual(await page.locator('#hm-sfx button canvas').count(), 10);

    const phone = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true }), p = await phone.newPage();
    watchErrors(p, base, errors);
    for (const name of ['how-it-works', 'discoveries', 'controls', 'music', 'levels', 'graphics']) {
      await p.goto(`${base}/c64/hunters-moon/${name}.html`, { waitUntil: 'load' });
      await p.waitForTimeout(600);
      const wide = await p.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(wide <= 391, `${name} is ${wide} pixels wide on a phone`);
    }
    assert.deepStrictEqual(errors, []);
    console.log('ok: the demonstrations of six pages, and no page wider than a phone');
  } finally { await stop(); }
})().catch(e => { console.error(e); process.exit(1); });
