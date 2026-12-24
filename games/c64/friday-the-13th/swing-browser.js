'use strict';
// Drives the Discoveries tab's "swing-over" widget in Chromium, on the page's own clock: Jason swings
// at friend 7 and never lands a blow, the three close-ups each say what they show, the friend dragged
// to the left half of the room is hit until they die, and friend 0, picked with their button, is hit
// in the right half. The sound starts off.
const assert = require('assert');
const { start, watchErrors, pageClock } = require('../../../kit/scripts/play_browser.js');

(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 1000 } });
    const errors = watchErrors(page, base), clock = await pageClock(page);
    await page.goto(`${base}/c64/friday-the-13th/discoveries.html`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.getElementById('swRoom').swing);
    const room = page.locator('#swRoom');
    await room.scrollIntoViewIfNeeded();
    await clock.hold();
    const state = () => page.evaluate(() => { const S = document.getElementById('swRoom').swing(); return { swings: S.swings, landed: S.landed, x: S.x, y: S.y, dead: S.dead }; });
    assert(await clock.until(async () => (await state()).swings >= 6, 8000, room), 'Jason should keep swinging');
    let s = await state();
    assert.strictEqual(s.landed, 0, 'no blow lands on friend 7 from the left');
    for (const [id, says] of [['sw1', /off the screen/], ['sw2', /passes over/], ['sw3', /stopped testing/]]) assert.match(await page.locator('#' + id).innerText(), says);
    assert.strictEqual(await page.getAttribute('#swSound', 'aria-pressed'), 'false', 'the sound starts off');

    await room.evaluate(e => e.scrollIntoView({ block: 'center' }));
    const b = await room.boundingBox(), k = b.width / 256, to = (x, y) => [b.x + (x + 12) * k, b.y + (y + 11) * k];
    await page.mouse.move(...to(s.x, s.y)); await page.mouse.down(); await page.mouse.move(...to(80, 59), { steps: 6 }); await page.mouse.up();
    s = await state();
    assert.deepStrictEqual([s.x, s.y], [80, 59], 'the friend goes where they are dragged');
    assert(await clock.until(async () => (await state()).dead, 15000, room), 'from the right, the blows land until friend 7 dies');
    assert(await clock.until(async () => /is dead after 5 blows/.test(await page.innerText('#swSay')), 1000, room), 'the page says so: ' + await page.innerText('#swSay'));

    assert(await clock.until(async () => !(await state()).dead, 8000, room), 'the friend stands up again');
    await page.locator('#swPick button', { hasText: 'Friend 0' }).click();
    await room.focus();
    for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowRight');
    assert((await state()).x >= 116, 'the arrow keys move the friend');
    assert(await clock.until(async () => (await state()).landed >= 2, 15000, room), 'from the left, the blows land on friend 0');
    assert.deepStrictEqual(errors, [], 'console errors');
    console.log('OK - swing-over: friend 7 is missed from the left and killed from the right; friend 0 is hit from the left');
  } finally { await stop(); }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
