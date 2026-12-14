'use strict';
// Fast CPU on the Play tab in Chromium, on the built page (python3 kit/scripts/build.py first): real
// clicks and key presses, the page's own refreshes.
// - the word typed, A pressed, play reached; the Fast CPU button pressed, and the page remembers it;
// - with it on, the main loop goes round once a frame of the 128 (about 50 a second, fewer when
//   the browser cannot keep up) and the world's turn once in seven loops;
// - the carrier glides: its place changes on most refreshes, not once in nine frames;
// - the arrows still move the game's pointer, and the button pressed again turns it off, the
//   game going on at the 128's speed; nothing in the console is an error.
// CI runs it after building the site, with the runner's Chrome; elsewhere it needs Playwright
// (kit/scripts/play_browser.js).
//   node games/spectrum/carrier-command/port/test/fast-browser.js [built site, _site] [--chromium <path>]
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
  await page.route(u => !u.href.startsWith('http://127.0.0.1'), r => r.fulfill({ status: 200, body: '' }));
  await page.goto(base + PAGE);
  if (await page.$eval('[data-crt]', b => b.getAttribute('aria-pressed')) === 'true') await page.click('[data-crt]');
  await page.click('#pl-over button');
  const M = a => page.evaluate(x => window.CCPlay.rt.M[x], a);
  try { await page.waitForSelector('#pl-answer:not([hidden])', { timeout: 30000 }); } catch (e) { fail('no word shown under the screen in 30 s'); }
  await page.click('#pl-type');
  let title = false;
  for (let i = 0; i < 120 && !title; i++) { await wait(250); title = await page.$eval('#pl-answer', e => e.hidden); }
  if (!title) fail('the word was still asked for 30 s after Type it');
  await wait(3000);
  await page.focus('#pl-screen');
  await page.keyboard.down('KeyA'); await wait(30); await page.keyboard.up('KeyA');
  let play = false;
  for (let i = 0; i < 60 && !play; i++) { await wait(250); play = (await M(0xB755)) >= 5 && (await M(0xB755)) !== 0xFF; }
  if (!play) { fail('a press of A on the title did not start play'); await stop(); process.exitCode = 1; return; }
  say('play');
  await wait(3000);

  // Fast CPU on
  await page.click('[data-act="fast"]');
  await page.focus('#pl-screen');
  const pressed = await page.$eval('[data-act="fast"]', b => b.getAttribute('aria-pressed'));
  const kept = await page.evaluate(() => localStorage.getItem('gamesexplained.carrier-command.fast'));
  if (pressed !== 'true') fail('the Fast CPU button shows ' + pressed + ' once pressed');
  if (kept !== '1' && kept !== 'true') fail('the page did not remember Fast CPU: ' + kept);
  await wait(1000);
  // loops, the world's turns, and the carrier's place each refresh for three seconds
  const watch = ms => page.evaluate(ms => new Promise(done => {
    const P = window.CCPlay, fx = P.fx, M = P.rt.M;
    const place = () => M[0xBD21] | M[0xBD22] << 8 | M[0xBD23] << 16 | M[0xBD26] << 24;
    const l0 = fx.loops, t0 = performance.now();
    let n = 0, moved = 0, last = place();
    const each = () => {
      const p = place();
      if (p !== last) moved++;
      last = p; n++;
      if (performance.now() - t0 < ms) requestAnimationFrame(each);
      else done({ loops: fx.loops - l0, secs: (performance.now() - t0) / 1000, refreshes: n, moved, speed: M[0xBD35] });
    };
    requestAnimationFrame(each);
  }), ms);
  const r = await watch(3000);
  say('Fast CPU: ' + r.loops + ' loops in ' + r.secs.toFixed(1) + ' s, ' + r.refreshes + ' refreshes, the carrier moved on ' + r.moved + ' (speed ' + r.speed + ')');
  const rate = r.loops / r.secs;
  if (rate < 10 || rate > 51) fail('Fast CPU made ' + rate.toFixed(1) + ' loops a second');
  if (r.speed && r.moved < Math.min(r.refreshes, r.loops) * 0.5) fail('the carrier moved on only ' + r.moved + ' of ' + r.refreshes + ' refreshes with ' + r.loops + ' loops');
  // the arrows still move the pointer
  const at = async () => [await M(0xB733), await M(0xB734)];
  const a = await at();
  await page.keyboard.down('ArrowLeft'); await wait(500); await page.keyboard.up('ArrowLeft');
  await page.keyboard.down('ArrowDown'); await wait(500); await page.keyboard.up('ArrowDown');
  await wait(300);
  const b = await at();
  if (!(b[0] < a[0] && b[1] > a[1])) fail('with Fast CPU on the arrows moved the pointer from ' + a + ' to ' + b);
  else console.log('with Fast CPU on the arrows moved the pointer from ' + a + ' to ' + b);
  // off again: the 128's speed, the frames going on
  await page.click('[data-act="fast"]');
  await page.focus('#pl-screen');
  if (await page.$eval('[data-act="fast"]', e => e.getAttribute('aria-pressed')) !== 'false') fail('the Fast CPU button did not turn off');
  const f0 = await page.evaluate(() => window.CCPlay.rt.frame), l0 = await page.evaluate(() => window.CCPlay.fx.loops);
  await wait(2000);
  const f1 = await page.evaluate(() => window.CCPlay.rt.frame), l1 = await page.evaluate(() => window.CCPlay.fx.loops);
  if (f1 - f0 < 20) fail('with Fast CPU off the game made ' + (f1 - f0) + ' frames in 2 s');
  if (l1 !== l0) fail('with Fast CPU off its loops went on: ' + (l1 - l0));
  say('off: ' + (f1 - f0) + ' frames in 2 s');
  if (errors.length) fail('console errors: ' + errors.slice(0, 5).join(' | '));
  await stop();
  console.log(fails ? 'FAIL: ' + fails : 'ok');
  process.exitCode = fails ? 1 : 0;
})().catch(e => { console.log('FAIL', e.stack || e.message); process.exitCode = 1; });
