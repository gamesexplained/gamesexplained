'use strict';
// The tabs other than Play, as the built site serves them: each opens with no error, and each of its
// widgets draws what the port gives it. Overview: opens. How it works: the scene, the eight lands of
// a map, the hero, the tables of objects, creatures and doors. Sound: six beeps. Discoveries: the hidden
// door shows when the crystal is ticked; the torc's pair differs; Cern's face and its two objects.
// Graphics: the loading picture, 20 poses and 10 masks, 65 objects, 201 shapes. Map: a land drawn
// with its doors, and the world's 23 lands.
//   node games/spectrum/tir-na-nog/pages-browser.js [<site>] [--chromium <path>]
const path = require('path');
const { start, watchErrors } = require(path.resolve(__dirname, '../../../kit/scripts/play_browser.js'));
let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const ok = (w) => console.log('ok   ' + w);
(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  const errors = watchErrors(page, base);
  const url = f => base + '/spectrum/tir-na-nog/' + f;
  // the share of a canvas's pixels that are not black, and a hash of them
  const lit = sel => page.$eval(sel, c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 30) n++; return n / (d.length / 4); });
  const sum = sel => page.$eval(sel, c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0;
    for (let i = 0; i < d.length; i++) h = (h * 31 + d[i]) >>> 0; return h; });
  const count = (sel, n, what, ms = 15000) => page.waitForFunction(([s, k]) => document.querySelectorAll(s).length >= k, [sel, n], { timeout: ms })
    .then(async () => { const k = await page.$$eval(sel, e => e.length); if (k === n) ok(what + ': ' + k); else fail(what + ': ' + k + ', not ' + n); },
      async () => fail(what + ': ' + await page.$$eval(sel, e => e.length)));

  await page.goto(url('index.html'));
  ok('overview opens');

  await page.goto(url('how-it-works.html'));
  await count('#ld-grid canvas', 8, 'how it works: the eight lands of one map');
  if (await lit('#sc-cv') > 0.2) ok('how it works: the scene is drawn'); else fail('how it works: the scene is blank');
  if (await lit('#hr-cv') > 0.2) ok('how it works: the hero is drawn'); else fail('how it works: the hero is blank');
  const rows = await page.$$eval('#dr-table tr', r => r.length - 1);
  if (rows >= 20) ok('how it works: ' + rows + ' doors with a key'); else fail('how it works: ' + rows + ' doors with a key');

  await page.goto(url('sound.html'));
  await count('#sn-buttons button', 6, 'sound: beeps');

  await page.goto(url('discoveries.html'));
  await page.waitForFunction(() => document.querySelectorAll('#cr-pics canvas').length === 3, null, { timeout: 15000 }).catch(() => {});
  const wall = await sum('#hd-cv');
  await page.check('#hd-crystal');
  const open = await sum('#hd-cv');
  if (wall !== open && await lit('#hd-cv') > 0.2) ok('discoveries: the hidden door shows with the crystal'); else fail('discoveries: the hidden door does not change');
  if (await sum('#tc-a') !== await sum('#tc-b')) ok('discoveries: the torc changes the hero'); else fail('discoveries: the torc pair is the same');
  await count('#cr-pics canvas', 3, 'discoveries: the face and its two objects');

  await page.goto(url('graphics.html'));
  if (await lit('#ld-cv') > 0.3) ok('graphics: the loading picture'); else fail('graphics: the loading picture is blank');
  await count('#hw-poses canvas', 20, 'graphics: poses');
  await count('#hw-masks canvas', 10, 'graphics: masks');
  await count('#ob-pics canvas', 65, 'graphics: objects');
  await count('#sh-pics canvas', 201, 'graphics: shapes');

  await page.goto(url('levels.html'));
  await page.waitForFunction(() => document.querySelectorAll('#wd-table tr').length > 1, null, { timeout: 15000 }).catch(() => {});
  const lands = await page.$$eval('#wd-table tr', r => r.length - 1);
  if (lands === 23) ok('map: 23 lands'); else fail('map: ' + lands + ' lands');
  const before = await sum('#mp-cv');
  await page.selectOption('#mp-land', '18');
  if (await sum('#mp-cv') !== before) ok('map: another land drawn'); else fail('map: the plan did not change');
  const hidden = await page.$$eval('#mp-doors td', t => t.filter(c => /hidden/.test(c.textContent)).length);
  if (hidden === 2) ok("map: Ruad's Retreat has two hidden doors"); else fail("map: Ruad's Retreat shows " + hidden + ' hidden doors');

  for (const e of errors) fail('page error: ' + e);
  await stop();
  console.log(fails ? fails + ' failed' : 'all passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
