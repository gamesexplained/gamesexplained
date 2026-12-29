'use strict';
// The How it works, Discoveries, Map, Graphics and Sound tabs in Chromium (and the Overview at a phone's width): every widget exercised from its
// first state, each result read back and held to the rule it shows, every canvas drawn, the sound
// not silent, no errors, and no page wider than a phone's screen.
//   node games/spectrum/sabre-wulf/site-browser.js   (after python3 kit/scripts/build.py)
const assert = require('assert/strict'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { start, watchErrors } = require(path.join(ROOT, 'kit/scripts/play_browser.js'));

async function check(browser, base) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }), page = await ctx.newPage(), errors = [];
  watchErrors(page, base, errors);
  const go = async file => {
    await page.goto(`${base}/spectrum/sabre-wulf/${file}.html`);
    await page.waitForFunction(() => typeof SWP !== 'undefined' && SWP.ready && document.querySelector('.sw-out'));
    await page.evaluate(() => SWP.ready);
    await page.waitForTimeout(300);
  };
  const text = async id => (await page.locator('#' + id).textContent()).trim();
  const range = async (id, v) => page.locator('#' + id).evaluate((el, n) => { el.value = n; el.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  const drawn = async () => {
    for (const s of await page.locator('main section').all()) await s.scrollIntoViewIfNeeded();
    for (const cv of await page.locator('main canvas:not(#tl-cv):not(.crt-screen)').all()) {   // the tape load draws through the CRT, with no 2D context
      const ok = await cv.evaluate(el => { const d = el.getContext('2d').getImageData(0, 0, el.width, el.height).data; for (let i = 4; i < d.length; i += 4) if (d[i] !== d[0] || d[i + 1] !== d[1] || d[i + 2] !== d[2]) return true; return false; });
      assert(ok, 'a canvas is blank: ' + (await cv.getAttribute('id')));
    }
  };
  // the share of a canvas's pixels that are not black
  const lit = id => page.locator('#' + id).evaluate(el => { const d = el.getContext('2d').getImageData(0, 0, el.width, el.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] | d[i + 1] | d[i + 2]) n++; return n / (d.length / 4); });

  // ---- How it works
  await go('how-it-works');
  // the live tape load comes first, and loads once Load is pressed
  assert.equal(await page.locator('main section').first().getAttribute('id'), 'tape-load', 'the tape load is the first section of How it works');
  await page.locator('#tl-go').click();
  await page.waitForTimeout(3000);
  assert.match(await text('tl-stat'), /^0:0[1-9] of 0:5[56]$/, 'the tape is loading');
  await page.locator('#tl-stop').click();
  // the frame drawn again: few pixels differ, the cleared screen is dark, the panel step lights it
  assert.match(await text('hw-frame-out'), /Room \$[0-9A-F]{2}, \d+ frames since the hand-over\./);
  const differ = await page.evaluate(() => { const m = /(\d+) of the 49,152 pixels differ/.exec(document.getElementById('hw-frame-out').textContent); return m ? +m[1] : 0; });
  assert(differ < 400, 'the frame drawn again differs in ' + differ + ' pixels');
  await range('hw-step', 0); const dark = await lit('hw-frame');
  await range('hw-step', 2); const room = await lit('hw-frame');
  assert(dark < 0.01 && room > 0.2, `cleared ${dark}, with the room ${room}`);
  assert.match(await text('hw-step-out'), /^The room's \d+ jungle graphics\.$/);
  await page.locator('#hw-walk').click();
  assert.match(await text('hw-frame-out'), /Room \$[0-9A-F]{2}/);
  // the room plans: the start room is plan 8, and the slider builds it graphic by graphic
  assert.match(await text('hw-room-out'), /^Plan 8: 19 graphics/);
  await range('hw-gfx', 1); const one = await lit('hw-room');
  await range('hw-gfx', 19); const all = await lit('hw-room');
  assert(all > one, 'more graphics light more of the room');
  await page.locator('#hw-room-next').click();
  assert.match(await page.locator('#hw-room-sel option:checked').textContent(), /Room \$A9/);
  // the ROM's dice: a start at $0000 reads $0000 to $01FF; the count is the number of clear top bits
  await range('hw-pass', 0); await range('hw-frames', 0);
  const want = await page.evaluate(() => { const M = SWP.fresh(); let n = 0; for (let a = 0; a < 512; a++) if (M[a] < 0x80) n++; return n; });
  assert.match(await text('hw-scatter-out'), new RegExp('\\$0000 and ends at \\$01FF: ' + want + ' objects'));
  // the creatures: with all four pieces every entry of the table counts
  await range('hw-pieces', 4);
  assert.match(await text('hw-pieces-v'), /4 pieces/);
  assert.equal(await page.locator('#hw-kinds div').filter({ hasText: 'not yet' }).count(), 0);
  await range('hw-pieces', 0);
  assert.equal(await page.locator('#hw-kinds div').filter({ hasText: 'not yet' }).count(), 7);
  // the amulet's sets
  await page.locator('#hw-set-next').click();
  assert.match(await text('hw-amulet-out'), /^Set 2 \(\$A2A1\): rooms \$9D, \$AC, \$2D, \$26\./);
  assert.equal(await page.locator('#hw-orchids tbody tr').count(), 5);
  await drawn();

  // ---- Discoveries
  await go('discoveries');
  assert.match(await text('d-fire-out'), /above and to the left of the fire\. The game goes through \$9E4E: x speed \$40, y speed left at \$00, so the fire heads right\./);
  const fire = page.locator('#d-fire'), box = await fire.boundingBox();
  await fire.click({ position: { x: box.width * 0.2, y: box.height * 0.8 } });
  assert.match(await text('d-fire-out'), /level with or below and to the left of the fire\. The fire aims at him: x speed \$C0, y speed \$40, so it heads left and down\./);
  assert.match(await text('d-nat-out'), /^Set 1: room \$43/);
  await page.locator('#d-nat-next').click();
  assert.match(await text('d-nat-out'), /^Set 2: room \$9D/);
  await range('d-chase-y', 96);
  assert.match(await text('d-chase-out'), /takes \$60 as its y speed: 6 pixels down/);
  await range('d-chase-y', 136);
  assert.match(await text('d-chase-out'), /takes \$88 as its y speed: 7 pixels up/);
  assert.match(await text('d-jump-out'), /^Sabre Man in room \$A8\. .* one of 8 rooms: \$98, \$99, \$9A, \$9B, \$B8, \$B9, \$BA, \$BB\. .*the native in \$44 and the native in \$E2 jump on their first turns\./);
  assert.match(await text('d-orch-out'), /^Room \$14 is built from plan 17\. 21 rooms share its orchid/);
  assert.equal(await page.locator('#d-plans figure').count(), 3);
  assert.match(await page.locator('#d-plans').textContent(), /Plan 1:.*Plan 19:.*Plan 36:/);
  assert.equal(await page.locator('#d-sprites figure').count(), 11);
  assert.equal(await page.locator('#d-sprites figure').filter({ hasText: 'never drawn' }).count(), 3);
  await drawn();

  // ---- Map
  await go('levels');
  assert.match(await text('m-room-out'), /^Room \$A8, row 10, column 8, where Sabre Man starts\. Plan 8/);
  assert.equal(await page.locator('#m-plans button').count(), 48);
  assert.equal(await page.locator('#m-plans button').filter({ hasText: 'no room' }).count(), 3);
  const map = page.locator('#m-map'), mb = await map.boundingBox();
  await map.click({ position: { x: mb.width * (8.5 / 16), y: mb.height * (8.5 / 16) } });
  assert.match(await text('m-room-out'), /^Room \$88, row 8, column 8, the cave\..*the guardian/);
  await page.locator('#m-show').selectOption('set0');
  await page.locator('#m-plans button').nth(8).click();
  assert.equal(await page.locator('#m-plans button').nth(8).getAttribute('aria-pressed'), 'true');
  await drawn();

  // ---- Graphics
  await go('graphics');
  // the cast: seven groups, the fourteen small creatures each with a left and a right
  assert.equal(await page.locator('#g-cast .sw-cast').count(), 7);
  assert.equal(await page.locator('#g-cast figure').filter({ hasText: /^left\s*right\s*(Wanders|Chases)/ }).count(), 14);
  assert.equal(await page.locator('#g-cast .sw-cast').last().locator('figure').count(), 3);
  // Sabre Man walking: each way he faces animates on its own canvas
  const walk = page.locator('#g-cast figure').first().locator('canvas');
  assert.equal(await walk.count(), 4);
  // His walk shows the pictures 1, 2, 3, 2 in turn, so two samples two frames apart can match:
  // sample for a second and expect all three pictures
  await walk.first().scrollIntoViewIfNeeded();
  const seen = new Set();
  for (let i = 0; i < 16; i++) { seen.add(await walk.first().evaluate(el => el.toDataURL())); await page.waitForTimeout(70); }
  assert.equal(seen.size, 3, 'Sabre Man walking left shows his three pictures');
  assert.match(await text('g-amulet-out'), /^1 piece found\./);
  const red1 = await lit('g-amulet');
  await page.locator('#g-pieces button').nth(1).click();
  assert.match(await text('g-amulet-out'), /^2 pieces found\./);
  assert(Math.abs((await lit('g-amulet')) - red1) < 0.2, 'the amulet stays drawn');
  // the loading picture starts as it comes into view, counting the bytes in; Skip shows it whole
  await page.locator('#g-load').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => /of 6,912 bytes/.test(document.getElementById('g-load-stat').textContent));
  await page.locator('#g-load-skip').click();
  await page.waitForTimeout(100);
  assert.equal(await text('g-load-stat'), 'Loaded: 6,912 bytes.');
  const pic = await page.locator('#g-load').evaluate(el => { const d = el.getContext('2d').getImageData(16, 16, 256, 192).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] | d[i + 1] | d[i + 2]) n++; return n / (d.length / 4); });
  assert(pic > 0.15, 'the loading picture is drawn: ' + pic);
  await drawn();

  // ---- Sound
  await go('sound');
  assert.match(await text('hw-tune-out'), /192 notes, 30\.1 seconds/);
  assert.equal(await page.locator('#hw-tunes button').count(), 5);
  // the effects make sound: the port's edges for each effect, and the readout after a press
  const quiet = await page.evaluate(() => ['tone_short', 'snort', 'sweep_tumble', 'death_noise'].filter(n => SWP.edges(P => P[n]({ ix: 0x9702 })).edges.length < 8));
  assert.deepEqual(quiet, [], 'effects with no sound');
  await page.locator('#hw-fx button').nth(5).click();
  assert.match(await text('hw-fx-out'), /An object picked up: \$BF25\. One call keeps the game waiting 24\.\d ms/);
  await drawn();

  // ---- every page fits a phone's screen
  const phone = await browser.newContext({ viewport: { width: 375, height: 800 } }), small = await phone.newPage();
  watchErrors(small, base, errors);
  for (const f of ['index', 'how-it-works', 'discoveries', 'levels', 'graphics', 'sound']) {
    await small.goto(`${base}/spectrum/sabre-wulf/${f}.html`);
    await small.waitForTimeout(800);
    const w = await small.evaluate(() => document.documentElement.scrollWidth);
    assert(w <= 376, `${f} is ${w} pixels wide on a 375-pixel screen`);
  }
  await phone.close();
  assert.deepEqual(errors, [], 'browser errors');
  console.log('OK: five tabs, every widget, the sound, the animation, the loading picture and the phone layout');
  await ctx.close();
}

(async () => {
  const session = await start(process.argv.slice(2));
  try { await check(session.browser, session.base); } finally { await session.stop(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
