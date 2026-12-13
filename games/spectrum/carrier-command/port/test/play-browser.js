'use strict';
// The Play tab in Chromium, on the built page (python3 kit/scripts/build.py first): real clicks and
// key presses, the page's own refreshes.
// - Start, then Type it under the screen types the manual's word, and the title follows;
// - A pressed for 30 ms starts the action game: a short press reaches the game;
// - the arrow keys held move the game's pointer (the Sinclair stick's keys, the controls at first);
// - the picture drawn changes with the pointer, and nothing in the console is an error.
// CI runs it after building the site, with the runner's Chrome; elsewhere it needs Playwright
// (kit/scripts/play_browser.js).
//   node games/spectrum/carrier-command/port/test/play-browser.js [built site, _site] [--chromium <path>]
const path = require('path');
const ROOT = path.resolve(__dirname, '../../../../..');
const { start, watchErrors } = require(path.join(ROOT, 'kit/scripts/play_browser.js'));
const PAGE = '/spectrum/carrier-command/play.html';

let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const wait = ms => new Promise(r => setTimeout(r, ms));
const T0 = Date.now();
const say = w => console.log(((Date.now() - T0) / 1000).toFixed(1) + ' s: ' + w);

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  const page = await browser.newPage();
  const errors = [];
  watchErrors(page, base, errors);
  // the fonts are the only thing from elsewhere: answered empty, off the network
  await page.route(u => !u.href.startsWith('http://127.0.0.1'), r => r.fulfill({ status: 200, body: '' }));
  await page.goto(base + PAGE);
  // the CRT screen off: without a graphics card its shader would hold the refreshes to a few a second
  if (await page.$eval('[data-crt]', b => b.getAttribute('aria-pressed')) === 'true') await page.click('[data-crt]');
  await page.click('#pl-over button');
  say('started');
  const M = a => page.evaluate(x => window.CCPlay.rt.M[x], a);
  // the question, and its word typed by the page's button
  try { await page.waitForSelector('#pl-answer:not([hidden])', { timeout: 30000 }); } catch (e) { fail('no word shown under the screen in 30 s'); }
  const text = await page.$eval('#pl-answer-text', e => e.textContent);
  say(text);
  await page.click('#pl-type');
  let title = false;
  for (let i = 0; i < 120 && !title; i++) { await wait(250); title = await page.$eval('#pl-answer', e => e.hidden); }
  if (!title) fail('the word was still asked for 30 s after Type it');
  await wait(3000);
  // A, briefly
  await page.focus('#pl-screen');
  await page.keyboard.down('KeyA'); await wait(30); await page.keyboard.up('KeyA');
  let play = false;
  for (let i = 0; i < 60 && !play; i++) { await wait(250); play = (await M(0xB755)) >= 5 && (await M(0xB755)) !== 0xFF; }
  say('frame ' + await page.evaluate(() => window.CCPlay.rt.frame));
  if (!play) fail('a 30 ms press of A on the title did not start play: screen ' + await M(0xB755));
  await wait(2000);
  // the arrows move the pointer, and the picture with it
  const shot = () => page.evaluate(() => Array.from(document.getElementById('pl-cv').getContext('2d').getImageData(0, 0, 320, 256).data.filter((v, i) => i % 7 === 0)).join());
  const at = async () => [await M(0xB733), await M(0xB734)];
  const a = await at(), s1 = await shot();
  await page.keyboard.down('ArrowRight'); await wait(600); await page.keyboard.up('ArrowRight');
  await page.keyboard.down('ArrowDown'); await wait(600); await page.keyboard.up('ArrowDown');
  await wait(500);
  const b = await at();
  if (!(b[0] > a[0] && b[1] > a[1])) fail('the arrows held moved the pointer from ' + a + ' to ' + b);
  else console.log('the arrows moved the pointer from ' + a + ' to ' + b);
  if (s1 === await shot()) fail('the picture did not change while the pointer moved');
  if (errors.length) fail('console errors: ' + errors.slice(0, 5).join(' | '));
  await stop();
  console.log(fails ? 'FAIL: ' + fails : 'ok');
  process.exitCode = fails ? 1 : 0;
})().catch(e => { console.log('FAIL', e.stack || e.message); process.exitCode = 1; });
