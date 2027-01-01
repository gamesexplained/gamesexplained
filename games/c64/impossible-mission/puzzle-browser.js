'use strict';
// Drives the puzzle solver on How it works in Chromium as a player would: three squares of a piece
// marked and drawn by hand, a wrong dot, two practice games solved whole, and the saved pieces kept
// over a reload. The practice games are dealt from fixed random numbers, so every run has the same
// pieces: an ordinary game, and one with a piece that looks the same cut in two ways.
// Run after building the site:
//   node games/c64/impossible-mission/puzzle-browser.js [<site>] [--chromium <path>]
const path = require('path');
const { start, watchErrors } = require(path.join(__dirname, '..', '..', '..', 'kit', 'scripts', 'play_browser.js'));
(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  let fail = 0;
  const check = (ok, what) => { if (!ok) fail++; console.log(ok ? 'ok  ' : 'FAIL', what); };
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 } }), errors = watchErrors(page, base);
    const url = base + '/c64/impossible-mission/mechanics.html';
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => window.imPuzzle);
    // one piece of the game's own dealing, entered with the mouse
    const p = await page.evaluate(() => {
      const { MissionPuzzle: P, imPuzzle } = window;
      let s = 5;
      const pieces = imPuzzle.solver.deal(() => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) >>> 16 & 255);
      const dots = pieces[1].dots, count = P.DOTS.map((cells) => cells.filter((d) => dots[d]).length);
      const full = [...count.keys()].filter((q) => count[q]).sort((a, b) => count[b] - count[a]).slice(0, 6);
      const k = (d) => (Math.floor(d / 48) & 7) * 8 + d % 8;
      return { flip: pieces[1].flip, empty: [...count.keys()].filter((q) => !count[q]), full, on: full.map((q) => P.DOTS[q].filter((d) => dots[d]).map(k)) };
    });
    const square = (q) => page.locator('#pz-squares button').nth(q), dot = (k) => page.locator('#pz-dots button').nth(k);
    for (const q of p.empty) await square(q).click();
    await page.click('#pz-copy');
    const say = () => page.textContent('#pz-say');
    let n = 0;
    for (; n < p.full.length && !(await say()).startsWith('Found'); n++) {
      await square(p.full[n]).click();
      for (const k of p.on[n]) await dot(k).click();
      await page.click('#pz-done');
    }
    check((await say()).startsWith('Found. It lies'), `a piece copied with the mouse is found after ${n} squares: ${await say()}`);
    check(await page.evaluate((f) => { const s = window.imPuzzle.state().piece.ways; return s.length === 1 && s[0].flip === f; }, p.flip), 'and lies the way it was dealt');
    check(await page.locator('#pz-twins canvas').count() === 2, 'its twin is drawn in two shapes');
    // a drag draws a line of dots
    await square(p.full[0]).click();
    await page.click('#pz-forget');
    await square(p.full[0]).click();
    await page.locator('#pz-dots').evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const a = await dot(19).boundingBox(), b = await dot(22).boundingBox();
    await page.mouse.move(a.x + 5, a.y + 5); await page.mouse.down(); await page.mouse.move(b.x + 5, b.y + 5, { steps: 2 }); await page.mouse.up();
    check(await page.$$eval('#pz-dots .dot', (e) => e.length) === 4, 'a drag draws four dots');
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('Space');
    check(await page.$$eval('#pz-dots .dot', (e) => e.length) === 5, 'the arrow keys and space draw a dot');
    for (const k of await page.$$eval('#pz-dots .dot', (e) => e.map((x) => +x.dataset.k))) await dot(k).click();
    for (const k of p.on[0]) await dot(k).click();
    await page.click('#pz-done');
    await page.click('#pz-save');
    await page.reload({ waitUntil: 'load' });
    check(await page.locator('#pz-saved figure').count() === 1, 'the saved piece is there after a reload');
    // two practice games, every piece: 4000145 deals a piece that looks the same cut in two
    // ways, and the other three pieces of its puzzle, copied in part, fit both
    for (const [seed, alike] of [[4000000, 0], [4000145, 1]]) {
      const name = alike ? 'the practice game with a piece cut in two ways' : 'the practice game';
      await page.evaluate((s) => {
        const random = Math.random;
        Math.random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
        try { document.getElementById('pz-deal').click(); } finally { Math.random = random; }
      }, seed);
      check(await page.locator('#pz-tray button').count() === 36, `${name} has 36 pieces`);
      let unsure = 0, twoWays = 0;
      for (let m = 0; m < 36; m++) {
        await page.locator('#pz-tray button').nth(m).click();
        if ((await say()).includes('looks the same cut in two ways')) twoWays++;
        if (await page.locator('#pz-save').isEnabled()) await page.click('#pz-save'); else unsure++;
      }
      check(twoWays === alike, `${name} has ${alike} such piece${alike === 1 ? '' : 's'} (${twoWays})`);
      const sets = await page.evaluate(() => { const { practice } = window.imPuzzle.state(); return { sets: [...document.querySelectorAll('.pz-set h4')].map((h) => h.textContent), practice: practice.map((x) => x.puzzle) }; });
      const four = sets.sets.map((t) => /^A puzzle/.test(t) ? t.match(/\d+/g).map((x) => sets.practice[x - 1]) : null);
      check(!unsure && four.length === 9 && four.every((f) => f && f.every((x) => x === f[0])), `all nine puzzles of ${name} are found, and only those`);
      const steps = await page.evaluate(() => {
        const { practice } = window.imPuzzle.state(), keys = ['no flips', 'left to right', 'upside down', 'upside down and left to right'];
        const all = [...document.querySelectorAll('.pz-set li')].map((e) => e.textContent.match(/^Piece (\d+): (.*)$/)).map((x) => [practice[x[1] - 1].flip, x[2].split(', or if that does not fit, ')]);
        return { n: all.length, right: all.filter(([f, t]) => t.includes(keys[f])).length, both: all.filter(([, t]) => t.length > 1).length };
      });
      check(steps.n === 36 && steps.right === 36 && steps.both === alike, `the flips listed for ${name} are the ones it was dealt with, ${alike} with a second to try (${JSON.stringify(steps)})`);
      check(!/needs one more square/.test(await page.textContent('#pz-saved')), `no piece of ${name} asks for a square it does not have`);
      await page.locator('.pz-set button').first().click();
      check(await page.locator('#pz-saved figure').count() === 32, `a solved puzzle of ${name} takes its four pieces away`);
      if (!alike) await page.click('#pz-deal');
    }
    await page.click('#pz-deal');
    check(await page.locator('#pz-saved figure').count() === 1, "the player's own piece is still there after the practice game");
    // a phone
    await page.setViewportSize({ width: 390, height: 844 });
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page fits a phone');
    for (const e of errors) check(false, 'page error: ' + e);
  } finally { await stop(); }
  process.exit(fail ? 1 : 0);
})();
