'use strict';
// The Overview, How it works, Discoveries, Levels, Graphics and Sound tabs in Chromium: every widget draws,
// answers its controls, and every sound button plays something that is not silence; the Play
// tab's Skip to the tunnel takes the ball to the tunnel; no page throws or logs an error, and none
// is wider than the window, at 1280 and at 390 pixels.
// Run after kit/scripts/build.py with node games/c16/powerball/pages-browser.js.
const assert = require('node:assert/strict');
const { start, watchErrors } = require('../../../kit/scripts/play_browser.js');

async function check(browser, base, width) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  p.setDefaultTimeout(120000);
  const errors = watchErrors(p, base);
  const at = s => p.locator(s);
  const text = s => at(s).textContent();
  const picture = s => at(s).evaluate(el => el.toDataURL());
  async function open(page, ready) {
    await p.goto(base + '/c16/powerball/' + page + '.html', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(ready);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), page + ' is wider than the window at ' + width);
  }
  // each buffer the sound player hands to the speakers: whether it swings both ways
  await p.addInitScript(() => {
    window.peaks = [];
    const startNode = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const a = this.buffer.getChannelData(0);
      window.peaks.push(a.some(x => x > 0.01) && a.some(x => x < -0.01));
      return startNode.apply(this, args);
    };
  });

  await open('index', () => [...document.querySelectorAll('#game img')].every(i => i.complete && i.naturalWidth));

  await open('how-it-works', () => /Height of each bounce/.test(document.getElementById('bn-state').textContent));
  assert.match(await text('#bn-state'), /Height of each bounce: 18, 18, 18/);
  await at('#bn-bar [data-m=held]').click();
  assert.match(await text('#bn-state'), /Height of each bounce: 18, 30, 66, 66 lines. Frames from one bounce to the next: 21, 27, 36, 36\./);
  await at('#bn-bar [data-m=once]').click();
  assert.match(await text('#bn-state'), /Height of each bounce: 18, 30, 18/);
  const ball = await picture('#box-cv');
  await at('#box-y').evaluate(el => { el.value = '7'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  assert.match(await text('#box-state'), /3 of its rows/);
  assert.notEqual(await picture('#box-cv'), ball);
  const blocks = await picture('#map-cv');
  await at('#map-blocks').click();
  assert.notEqual(await picture('#map-cv'), blocks);
  await open('discoveries', () => /239 of the level's 243/.test(document.getElementById('gap-state').textContent));
  const tunnel = await picture('#gap-cv');
  await at('#gap-bar [data-k="4"]').click();
  assert.match(await text('#gap-state'), /243 of 243 columns/);
  assert.notEqual(await picture('#gap-cv'), tunnel);
  const beyond = await picture('#beyond-cv');
  await at('#beyond-kind').click();
  assert.notEqual(await picture('#beyond-cv'), beyond);
  assert.equal(await at('#nine-table tbody tr').count(), 9);

  await open('sound', () => document.querySelectorAll('#pb-sound .tedsnd-bar > button').length > 1);
  for (const box of ['#pb-music', '#pb-sound']) {
    const buttons = at(box + ' .tedsnd-bar > button');
    const n = await buttons.count();
    for (let i = 0; i < n - 1; i++) {        // the last is Stop
      await buttons.nth(i).click();
      await buttons.nth(n - 1).click();
    }
  }
  assert.deepEqual(await p.evaluate(() => window.peaks), Array(7).fill(true));
  // the jingle's two lines of notes: seven bars on each, in the note colours
  assert.equal(await p.evaluate(() => {
    const c = document.getElementById('jg-cv').getContext('2d');
    let bars = 0;
    for (const y of [26, 82]) {
      const d = c.getImageData(0, y, 640, 1).data;
      for (let x = 110, on = false; x < 640; x++) {
        const lit = d[4 * x] > 200 && d[4 * x + 1] > 100 && d[4 * x + 2] < 120;
        if (lit && !on) bars++;
        on = lit;
      }
    }
    return bars;
  }), 14);

  await open('levels', () => /Level 1:/.test(document.getElementById('lv-state').textContent));
  const one = await picture('#lv-cv');
  await at('#lv-next').click();
  assert.match(await text('#lv-state'), /^Level 2:/);
  assert.notEqual(await picture('#lv-cv'), one);
  await at('#lv-select').selectOption('10');
  assert.match(await text('#lv-state'), /^After level 9/);
  assert.equal(await at('#lv-table tbody tr').count(), 9);

  await open('graphics', () => document.querySelectorAll('#cast-table canvas').length >= 6);
  await at('#go-cv').scrollIntoViewIfNeeded();
  const word = await picture('#go-cv');
  await p.waitForFunction(old => document.getElementById('go-cv').toDataURL() !== old, word);
  const tiles = await picture('#bl-cv');
  await at('#bl-kind').click();
  assert.notEqual(await picture('#bl-cv'), tiles);

  // the Play tab's Skip to the tunnel: level 9 played to the tunnel, every ball left, the ball
  // kept there with right held
  await open('play', () => document.querySelector('#pl-over button'));
  await at('button[data-skip]').click();
  await p.waitForFunction(() => /at the tunnel/.test(document.getElementById('pl-status').textContent));
  const atTunnel = () => p.evaluate(() => { const M = PowerPlay.rt.M, Z = PowerPort.Z; return [M[Z.level_cols], M[Z.lives]].join(); });
  assert.equal(await atTunnel(), '239,4');
  await p.keyboard.down('ArrowRight');
  await p.waitForTimeout(2000);
  await p.keyboard.up('ArrowRight');
  assert.equal(await atTunnel(), '239,4');

  await p.close();
  assert.deepEqual(errors, []);
  console.log('Powerball pages passed at ' + width + 'px');
}

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try { for (const width of [1280, 390]) await check(browser, base, width); }
  finally { await stop(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
