'use strict';
// The tabs other than Play, as the built site serves them: each opens with no error, and each of its
// widgets draws what the port gives it. How it works: the pass steps, the jump and the guardian step,
// a special cavern runs. Sound: the title tune plays and lights the piano, an effect plays. Caverns:
// a cavern runs and the table has all twenty. Graphics: the cards are drawn. Discoveries: the
// leftovers, the source, the cheat typed on the keys and its jump, and both drops.
//   node games/spectrum/manic-miner/pages-browser.js [<site>] [--chromium <path>]
const path = require('path');
const { start, watchErrors } = require(path.resolve(__dirname, '../../../kit/scripts/play_browser.js'));
let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const ok = (w) => console.log('ok   ' + w);
(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  const errors = watchErrors(page, base);
  const url = f => base + '/spectrum/manic-miner/' + f;
  // the share of a canvas's pixels that are not black
  const lit = id => page.$eval('#' + id, c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 30) n++; return n / (d.length / 4); });
  const text = sel => page.textContent(sel);
  const waitText = (sel, re, ms = 8000) => page.waitForFunction(([s, r]) => new RegExp(r).test(document.querySelector(s).textContent), [sel, re.source], { timeout: ms }).then(() => true, () => false);

  await page.goto(url('how-it-works.html'));
  if (!await waitText('#ps-stat', /Step 1 of 6/)) fail('how it works: the pass did not load');
  for (let i = 0; i < 5; i++) await page.click('#ps-next');
  if (/copied to the screen/.test(await text('#ps-read'))) ok('how it works: the pass steps to the copy'); else fail('how it works: the pass: ' + await text('#ps-read'));
  await page.waitForFunction(() => +document.getElementById('jp-step').max > 0, null, { timeout: 20000 }).catch(() => {});
  const looks = await page.$eval('#jp-step', e => { const out = [];
    for (let i = 0; i <= +e.max; i++) { e.value = i; e.dispatchEvent(new Event('input')); const t = document.getElementById('jp-read').textContent; if (/looks for a floor/.test(t)) out.push(i + ':' + /count (\d+)/.exec(t)[1] + (/finds the ledge/.test(t) ? ' lands' : '')); }
    return out.join(','); });
  if (looks === '14:13 lands') ok('how it works: the jump looks for a floor at count 13, and lands on the ledge'); else fail('how it works: the jump looks for a floor at ' + looks);
  await page.$eval('#gd-step', e => { e.value = e.max; e.dispatchEvent(new Event('input')); });
  if (/dies/.test(await text('#gd-read'))) ok('how it works: the guardian kills at the last pass'); else fail('how it works: the guardian: ' + await text('#gd-read'));
  if (await lit('sp-cv') > 0.1) ok('how it works: a special cavern runs'); else fail('how it works: the special cavern is blank');

  await page.goto(url('sound.html'));
  await page.click('#mu-title');
  if (await waitText('#mu-stat', /^[1-9][\d.]* s of 20\.2 s/)) ok('sound: the title tune plays'); else fail('sound: the title tune: ' + await text('#mu-stat'));
  // a note of two pitches lights a red key and a cyan one; a note of one pitch lights one cyan key
  const red = await page.waitForFunction(() => { const c = document.getElementById('mu-cv'), d = c.getContext('2d').getImageData(16, 16 + 15 * 8, 256, 8).data;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 1] < 60 && d[i + 2] < 60) return true; return false; }, null, { timeout: 8000 }).then(() => true, () => false);
  if (red) ok('sound: a piano key is lit red'); else fail('sound: no piano key lit');
  await page.click('#mu-stop');
  await page.click('[data-fx=bonus]');
  if (await waitText('#fx-stat', /of 2\.4 s/)) ok('sound: the air bonus plays'); else fail('sound: the air bonus: ' + await text('#fx-stat'));
  await page.click('#fx-stop');

  await page.goto(url('levels.html'));
  if (await waitText('#cv-read', /Central Cavern: 5 items/)) ok('caverns: Central Cavern runs'); else fail('caverns: ' + await text('#cv-read'));
  const rows = await page.$$eval('#cv-rows tr', r => r.length);
  if (rows === 20) ok('caverns: the table has 20 rows'); else fail('caverns: ' + rows + ' rows');
  if (await lit('sk-title') > 0.2 && await lit('sk-last') > 0.2) ok('caverns: the title screen and The Final Barrier drawn'); else fail('caverns: the sky pair is blank');

  await page.goto(url('graphics.html'));
  await page.waitForFunction(() => document.querySelectorAll('#gd-cards .mm-card').length === 20, null, { timeout: 8000 }).catch(() => {});
  const cards = await page.$$eval('.mm-card', c => c.length);
  if (cards === 44) ok('graphics: 44 cards (20 guardians, 20 items and portals, 4 spare pictures)'); else fail('graphics: ' + cards + ' cards');
  if (await lit('wl-strip') > 0.05) ok('graphics: Willy drawn'); else fail('graphics: Willy blank');

  await page.goto(url('discoveries.html'));
  if (!await waitText('#cp-read', /as the game plays it/)) fail('discoveries: the leftovers did not load');
  await page.click('#cp-back');
  if (/dies on the next pass/.test(await text('#cp-read'))) ok('discoveries: Skylab Landing Bay with its guardians back kills Willy on the pass after they return'); else fail('discoveries: ' + await text('#cp-read'));
  const lines = await page.$eval('#src-text', e => e.textContent.split('\n').length);
  if (lines === 191 || lines === 192) ok('discoveries: ' + lines + ' lines of source'); else fail('discoveries: ' + lines + ' lines of source');
  for (const d of '6031769') await page.click(`#ch-keys button:text-is("${d}")`);
  await page.click('#ch-pick button:text-is("1")'); await page.click('#ch-pick button:text-is("2")');
  if (/cavern 4, Abandoned Uranium Workings/.test(await text('#ch-read'))) ok('discoveries: the cheat, then 6 + 1 + 2, goes to the fourth cavern'); else fail('discoveries: the cheat: ' + await text('#ch-read'));
  await page.click('#dr-jump');
  await page.$eval('#dr-step', e => { e.value = e.max; e.dispatchEvent(new Event('input')); });
  const jumpEnd = await text('#dr-read');
  await page.click('#dr-walk');
  await page.$eval('#dr-step', e => { e.value = e.max; e.dispatchEvent(new Event('input')); });
  const walkEnd = await text('#dr-read');
  if (/at 14.*dies/.test(jumpEnd) && /at 10.*lives/.test(walkEnd)) ok('discoveries: the jump off dies at 14, the walk off lives at 10'); else fail('discoveries: drops: ' + jumpEnd + ' / ' + walkEnd);

  await page.goto(url('index.html'));
  await page.waitForTimeout(500);
  if (errors.length) fail('errors: ' + errors.join('; ')); else ok('no errors on the five tabs');
  await stop();
  if (fails) { console.log(fails + ' failed'); process.exit(1); }
  console.log('all passed');
})();
