'use strict';
// The built pages in a browser: every widget draws, and the figures the text quotes are what the data gives.
const assert = require('assert');
const { start } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const open = async (name, fn) => { await page.goto(`${base}/c64/road-runner/${name}.html`, { waitUntil: 'load' }); await page.waitForFunction(fn || (() => RR.M)); };
    // a canvas that drew nothing is of one colour
    const blank = () => page.evaluate(async () => { const out = []; for (const c of document.querySelectorAll('main canvas')) { c.scrollIntoView(); await new Promise(r => setTimeout(r, 120)); if (!c.width) continue; const d = new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer); if (d.every(v => v === d[0])) out.push(c.id || c.parentNode.innerText); } return out; });

    await open('index', () => true);
    await open('how-it-works'); assert.deepStrictEqual(await blank(), []);
    await open('discoveries', () => window.rrHole);
    assert.equal(await page.evaluate(() => rrHole), 9);
    assert.deepStrictEqual(await blank(), []);
    // the button lays the missing mine and takes it away again
    const pic = () => page.evaluate(() => document.getElementById('rr-lost').toDataURL());
    const without = await pic(); await page.locator('[data-lost="1"]').click(); assert.notEqual(await pic(), without);
    await page.locator('[data-lost="0"]').click(); assert.equal(await pic(), without);

    await open('levels', () => window.rrCount);
    // seed, mines, lemonade, paint, pellets
    assert.deepStrictEqual(await page.evaluate(() => [9, 12, 14].map(l => rrCount(l).o.slice(1))), [[65, 58, 6, 1, 0], [53, 107, 3, 0, 17], [111, 66, 0, 0, 11]]);
    assert.equal(await page.locator('#rr-nums tr').count(), 16);
    assert.equal(await page.evaluate(() => Math.max(...Array.from({ length: 16 }, (_, l) => rrCount(l).o[2]))), 107);
    for (let l = 0; l < 16; l++) { await page.selectOption('#rr-level', String(l)); assert((await page.locator('#rr-info').innerText()).startsWith(`Level ${l + 1},`)); }
    assert.deepStrictEqual(await blank(), []);
    await open('graphics'); await page.waitForTimeout(300); assert.deepStrictEqual((await blank()).filter(n => n !== 'Explosion'), []);   // the explosion flashes on and off
    assert.equal(await page.locator('#rr-unused figure').count(), 15);
    await open('music', () => document.querySelectorAll('main button').length > 20);
    assert.deepStrictEqual(errors, []);
    console.log('OK - the pages draw, and their figures match the data');
  } finally { await stop(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
