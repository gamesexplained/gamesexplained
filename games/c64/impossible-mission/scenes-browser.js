'use strict';
// Drives the live scenes (reference/mission-scene.js) on How it works, Discoveries, Map, Controls,
// Sound and Graphics in Chromium, on the page's own clock: what each demonstration promises has to
// happen on the page. The scenes are held to the game's code by test_scene.js and test_play.js.
// Run after building the site:
//   node games/c64/impossible-mission/scenes-browser.js [<site>] [--chromium <path>]
const path = require('path');
const { start, watchErrors, pageClock } = require(path.join(__dirname, '..', '..', '..', 'kit', 'scripts', 'play_browser.js'));
(async () => {
  const { browser, base, stop } = await start(process.argv.slice(2));
  let fail = 0;
  const check = (ok, what) => { if (!ok) fail++; console.log(ok ? 'ok  ' : 'FAIL', what); };
  const errors = [];
  async function open(tab, ready) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 1000 } });
    watchErrors(page, base, errors);
    const clock = await pageClock(page);
    await page.goto(`${base}/c64/impossible-mission/${tab}.html`, { waitUntil: 'load' });
    await page.waitForFunction(ready, null, { timeout: 60000 });
    await clock.hold();
    const see = async (id) => { await page.locator(id).evaluate((e) => e.scrollIntoView({ block: 'center' })); await clock.run(100); };
    const text = (id) => page.textContent(id);
    const sum = (id) => page.$eval(id, (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (Math.imul(h, 31) + d[i] + d[i + 1] * 3 + d[i + 2] * 7) | 0; return h; });
    // how many different pictures a canvas shows over ms of the page's time
    const moves = async (id, ms = 1000) => { await see(id); const all = new Set(); for (let t = 0; t < ms; t += 100) { await clock.run(100); all.add(await sum(id)); } return all.size; };
    const until = (f, ms, id) => clock.until(f, ms, id && page.locator(id), 100);
    // a scene run on by itself, ten frames at a time and unpainted, until f() is so: the long waits
    // of a check, at a tenth of what painting every frame would take
    const ahead = async (scene, f, seconds) => { for (let n = 0; n < seconds * 5; n++) { if (await f()) return true; await page.evaluate(`${scene}.run(10)`); } return f(); };
    return { page, ready, clock, see, text, moves, until, ahead };
  }
  // the page loaded again at a phone's width: Chrome can go on giving the old width of a page that was
  // scrolled before its window shrank, and a table too wide for the phone then passes
  const narrow = async (p, name) => {
    await p.page.setViewportSize({ width: 390, height: 800 });
    await p.page.reload({ waitUntil: 'load' });
    await p.page.waitForFunction(p.ready, null, { timeout: 60000 });
    const over = await p.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(over <= 0, `${name} fits a phone's width${over > 0 ? `, but for ${over} pixels` : ''}`);
    await p.page.close();
  };
  try {
    let p = await open('mechanics', () => window.missionMechanics && window.missionMechanics.ready);
    await p.see('#rb-cv');
    check(await p.ahead('missionMechanics.robots.s', async () => (await p.text('#rb-say')).startsWith('The robot, or its zap'), 12), 'a robot that sees him fires, and he is electrocuted');
    check(await p.page.locator('#rb-lines li[aria-current]').count() === 1, 'one line of its script is lit');
    await p.ahead('missionMechanics.robots.s', () => p.page.evaluate(() => missionMechanics.robots.s.can()), 12);
    check(await p.moves('#rb-cv') > 3, 'the robots move');
    await p.page.selectOption('#rb-pick', '16'); await p.see('#rb-cv');
    {                                                                 // picked up on one floor and dropped over another
      const box = await p.page.locator('#rb-cv').boundingBox(), at = () => p.page.evaluate(() => missionMechanics.robots.s.at());
      const to = (x, y) => [box.x + (x + 12 - 24) * box.width / 320, box.y + (y + 9 - 51) * box.height / 200], a = await at();
      await p.page.mouse.move(...to(a.x, a.y)); await p.page.mouse.down(); await p.page.mouse.move(...to(270, 195), { steps: 8 }); await p.clock.run(200); await p.page.mouse.up(); await p.clock.run(1500);
      const b = await at();
      check(Math.abs(b.x - 270) < 12 && b.y === 214, `he is dragged across the room and lands on the bottom floor (${b.x}, ${b.y})`);
    }
    await p.page.click('#rb-snooze'); await p.clock.run(200);
    check((await p.text('#rb-say')).startsWith('The robots are snoozing'), 'a snooze puts the robots to sleep');
    await p.page.evaluate(() => missionMechanics.ball.s.run(100));
    check(await p.moves('#bl-cv') > 3, 'the ball flies');
    check(await p.moves('#ta-cv', 4000) > 5, 'the puzzle comes apart');
    await p.see('#pc-cv'); await p.page.click('#pc-solve');
    check(await p.ahead('missionMechanics.computer.s', async () => (await p.text('#pc-say')).startsWith('Solved'), 60), 'the pocket computer is shown solving a puzzle');
    await p.page.click('#pc-new'); await p.clock.run(1500);
    {
      const box = await p.page.locator('#pc-cv').boundingBox(), press = async (x, y) => { await p.page.mouse.click(box.x + (x - 24) * box.width / 320, box.y + (y - 170) * box.height / 81); await p.clock.run(2500); };
      await press(100, 188); await press(160, 188);
      check(await p.page.evaluate(() => missionMechanics.computer.s.M[0x93] === 1), 'a piece pressed, and then a slot, puts the piece there');
    }
    check(await p.ahead('missionMechanics.terminal.s', async () => (await p.text('#st-say')).startsWith('Up and down'), 8), 'he logs on at the security terminal');
    await p.see('#ck-pal'); await p.page.click('#ck-reset'); await p.clock.run(3000);
    const real = await p.page.evaluate(() => missionMechanics.clocks.lanes.map((l) => l.s.play.frames));
    await p.page.click('#ck-hour');
    const g = [await p.text('#ck-ntsc-g'), await p.text('#ck-pal-g')];
    check(/^1:00:0/.test(g[0]) && /^12:50:0/.test(g[1]) && real[0] > real[1], `an hour on, the American clock says ${g[0]} and the European ${g[1]}`);
    await p.see('#sc-cv');
    const score = () => p.text('#sc-sum');
    check(await score() === '20,800', 'the score adds up for the settings on arrival');
    await p.page.locator('#sc-left').fill('60'); await p.clock.run(1200);
    const printed = await p.page.evaluate(() => { const M = missionMechanics.tally.s.M; let t = ''; for (let i = 0; i < 1000; i++) { const v = M[0x4000 + i]; t += v >= 0x8B && v < 0x95 ? v - 0x8B : ' '; } return t.trim().split(/ +/); });
    check(await score() === '13,600' && printed.includes('13600'), `the game's own tally prints the page's sum (${await score()})`);
    check(await p.moves('#ecv') > 3, 'the lights of the control room twinkle');
    await narrow(p, 'How it works');

    p = await open('discoveries', () => window.missionDiscoveries && window.missionDiscoveries.ready);
    await p.see('#dv-ball'); await p.page.click('#dv-ball-again');
    check(await p.ahead('missionDiscoveries.ball', async () => (await p.text('#dv-ball-say')).startsWith('The ball touched a robot'), 8), 'the ball meets a robot and is gone');
    await p.see('#dv-alive');
    check(await p.ahead('missionDiscoveries.alive.s', async () => /for [3-9]\.\d seconds/.test(await p.text('#dv-alive-say')), 15), `held up, he stands: ${await p.text('#dv-alive-say')}`);
    await p.page.click('#dv-hold');
    check(await p.until(async () => (await p.text('#dv-alive-say')) === 'He dies.', 1000, '#dv-alive'), 'let go, he dies');
    check(await p.ahead('missionDiscoveries.sleeper', () => p.page.evaluate(() => { missionDiscoveries.robot.run(10); return missionDiscoveries.sleeper.deaths > 0; }), 15) && await p.page.evaluate(() => !missionDiscoveries.robot.deaths), 'the sleeping ball kills him, and the sleeping robot has not');
    await p.see('#dv-shared'); await p.page.click('input[name=dv-zap][value=zap]');
    check(await p.ahead('missionDiscoveries.shared', () => p.page.evaluate(() => missionDiscoveries.shared.zapped), 8), 'given scripts that fire, a robot turns the ball into a zap');
    check(await p.moves('#dv-guard') > 2, 'the game runs with both values right');
    await p.page.click('#dv-colour');
    check(await p.moves('#dv-guard') === 1, 'and stops with the colour changed');
    const ink = await p.page.$eval('pre.asm', (e) => { const l = (c) => c.match(/\d+/g).slice(0, 3).map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0), s = getComputedStyle(e), a = l(s.color), b = l(s.backgroundColor); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); });
    check(ink > 7, `the code can be read: its contrast is ${ink.toFixed(1)} to 1`);
    await narrow(p, 'Discoveries');

    p = await open('levels', () => window.missionMap && window.missionMap.ready);
    check(await p.moves('#rcv') > 3, 'the room is alive');
    let empty = 0;
    for (let r = 0; r < 32; r++) if (await p.page.evaluate((r) => { missionMap.rooms.open(r); const s = missionMap.rooms.s; s.run(4); return !s.entered || s.M[0x7E] !== r || s.broken; }, r)) empty++;
    check(!empty, 'all 32 rooms open');
    await p.see('#mcv'); await p.page.click('#mroll');
    check(await p.until(async () => (await p.text('#mcap')).startsWith('All 32'), 6000, '#mcv'), 'a stronghold is carved, room by room');
    await p.page.click('#dl-deal'); await p.clock.run(200);
    const n = await p.page.evaluate(() => missionMap.count);
    check(n.p === 36 && n.s === 9 && n.l === 9 && n.none === 72, 'a new deal hides 36 pieces and 18 passwords, and leaves 72 places empty');
    await p.see('#rr-cv'); await p.page.click('#rr-play');
    check(await p.until(async () => (await p.text('#rr-say')) === 'The end of the record.', 30000, '#rr-cv'), 'a room is built from its bytes');
    await narrow(p, 'Map');

    p = await open('controls', () => window.missionControls && window.missionControls.ready);
    const at = () => p.page.evaluate(() => missionControls.places.s.at()), pick = async (name) => { await p.page.click(`#cp-pick button:text-is("${name}")`); await p.see('#cp-cv'); };
    await pick('On a lifting platform'); await p.page.focus('#cp-cv');
    const y = (await at()).y; await p.page.keyboard.down('ArrowDown'); await p.clock.run(1500); await p.page.keyboard.up('ArrowDown');
    check((await at()).y > y + 20, 'down takes the platform down with him');
    check(await p.page.evaluate(() => { const s = missionControls.places.s; missionControls.places.go('search'); s.run(5); s.held = 1; s.run(30); return s.M[0x3F] === 0x0F; }), 'up at the bookcase searches it');
    await p.page.evaluate(() => missionControls.places.go('room'));
    await p.see('#rs-cv'); await p.page.click('#rs-speak'); await p.clock.run(300); await p.page.click('#rs-key');
    check(await p.page.evaluate(() => missionControls.refused === 1 && !missionControls.restored), 'RESTORE does nothing while Elvin speaks');
    await p.ahead('missionControls.restore', () => p.page.evaluate(() => !missionControls.restore.talking), 8); await p.page.click('#rs-key');
    check(await p.ahead('missionControls.restore', () => p.page.evaluate(() => missionControls.restored === 1 && missionControls.restore.talking), 8), 'and starts a new game when he has finished');
    await narrow(p, 'Controls');

    p = await open('music', () => window.missionSound && window.missionSound.ready);
    const quiet = await p.page.evaluate(() => { const E = missionSound.effects, none = []; for (const k of Object.keys(E.FX)) { E.pick(k); E.s.run(160); if (!E.past.some((v) => v.some(Boolean))) none.push(k); } return none; });
    check(!quiet.length, `every effect sounds${quiet.length ? ', but for ' + quiet : ''}`);
    await p.see('#ph-cv'); await p.page.click('#dial2');
    check(await p.ahead('missionSound.phone.s', () => p.page.evaluate(() => missionSound.phone.dialled === '5554213'), 12), 'the phone dials 555-4213');
    await p.see('#cr-cv'); await p.page.click('#cr-again'); await p.page.click('#cr-show');
    check(await p.ahead('missionSound.code.s', () => p.page.evaluate(() => missionSound.code.wins === 1), 25), 'the code room is shown solved');
    await narrow(p, 'Sound');

    p = await open('graphics', () => window.imGraphics && window.imLoading);
    let still = [];
    await p.see('#who');
    for (const k of ['run', 'jump', 'zapped', 'zap', 'ball', 'robot']) { const id = `#who button[data-k=${k}] canvas`; if (await p.moves(id, 1500) < 2) still.push(k); }
    check(!still.length, `the cast moves all at once${still.length ? ', but for ' + still : ''}`);
    await p.see('#ld-cv'); await p.page.click('#ld-again');
    check(await p.until(() => p.page.evaluate(() => imLoading.shown() === 1000), 6000, '#ld-cv'), 'the loading screen comes in');
    await narrow(p, 'Graphics');
    for (const e of errors) check(false, 'page error: ' + e);
  } finally { await stop(); }
  console.log(fail ? `${fail} failed` : 'all as the pages promise');
  process.exit(fail ? 1 : 0);
})();
