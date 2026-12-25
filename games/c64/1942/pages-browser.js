'use strict';
// The built pages in a browser: every widget draws, and the figures the text quotes are what the listing's bytes give.
const assert = require('assert');
const { start } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const open = async (name, fn) => { await page.goto(`${base}/c64/1942/${name}.html`, { waitUntil: 'load' }); await page.waitForFunction(fn || (() => N42.M)); };
    // a canvas that drew nothing is of one colour
    const drawn = () => page.evaluate(async () => { const out = []; for (const c of document.querySelectorAll('main canvas')) { c.scrollIntoView(); await new Promise(r => setTimeout(r, 120)); if (!c.id || !c.width) continue; const d = new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer); if (d.every(v => v === d[0])) out.push(c.id); } return out; });

    await open('how-it-works', () => window.n42Laps);
    assert.deepStrictEqual(await page.evaluate(() => [1, 6].map(l => parseInt(n42Laps(l)))), [34, 0]);
    assert.deepStrictEqual(await page.evaluate(() => Array.from({ length: 24 }, (_, i) => 24 - i).filter(s => !N42.hasPow(s))), [11, 1]);
    assert.deepStrictEqual(await drawn(), []);

    await open('discoveries', () => window.n42Bug);
    assert.deepStrictEqual(await page.evaluate(() => n42Bug()), [3, 7]);
    // stages with a big bomber, and those where small planes come after one
    assert.deepStrictEqual(await page.evaluate(() => { let big = 0, then = 0; for (let s = 24; s; s--) { const W = N42.waves(s).map(a => N42.M[a] << 8 | N42.M[a + 1]), b = W.findIndex(m => m & 32); if (b < 0) continue; big++; if (W.slice(b + 1).some(m => m >> 9)) then++; } return [big, then]; }), [17, 13]);
    assert.deepStrictEqual(await page.evaluate(() => [22, 18, 14, 10, 6, 2].map(n42Wing)), [77, 76, 74, 81, 75, 76]);
    await page.locator('#n42-esl').click();
    assert((await page.locator('#n42-name').innerText()).includes('pause key is unlocked'));
    await page.locator('#n42-ty').click();
    assert((await page.locator('#n42-name').innerText()).includes('stage select is unlocked'));
    assert.deepStrictEqual(await drawn(), []);

    await open('levels');
    assert.equal(await page.locator('#n42-rows tr').count(), 24);
    assert.deepStrictEqual(await drawn(), []);
    await open('graphics');
    assert.deepStrictEqual((await drawn()).filter(id => id !== 'n42-loading'), []);
    await open('music', () => document.querySelectorAll('main button').length > 20);
    assert.deepStrictEqual(errors, []);
    console.log('OK - the pages draw, and their figures match the listing');
  } finally { await stop(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
