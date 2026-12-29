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
    // A canvas that drew nothing is of one colour. The animated ones draw only once they are on the
    // screen and the page gets a frame, which on a busy machine takes longer than any fixed wait, so
    // each is given up to 20 seconds and left as soon as it has drawn.
    const blank = () => page.evaluate(async () => {
      const drawn = c => { const d = new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer); return d.some(v => v !== d[0]); };
      const out = [];
      for (const c of document.querySelectorAll('main canvas')) {
        if (!c.width) continue;
        c.scrollIntoView();
        const end = performance.now() + 20000;
        while (!drawn(c) && performance.now() < end) await new Promise(r => setTimeout(r, 50));
        if (!drawn(c)) out.push(c.id || c.parentNode.innerText);
      }
      return out;
    });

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
    await open('graphics'); assert.deepStrictEqual(await blank(), []);
    assert.equal(await page.locator('#rr-unused figure').count(), 15);
    await open('music', () => document.querySelectorAll('main button').length > 20);
    assert.deepStrictEqual(errors, []);
    console.log('OK - the pages draw, and their figures match the data');
  } finally { await stop(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
