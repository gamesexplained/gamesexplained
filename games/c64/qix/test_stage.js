#!/usr/bin/env node
'use strict';
// What the demonstrations on How it works, Discoveries, Graphics and Music show, held to the port they
// run and to the game's own code. The pages' own blocks run here in node: the port, the stage
// (port/page/stage.js) and the scenes beside it.
// - On the game's code, on the kit's C64, played from its menu with the stick: a line drawn slowly pays
//   twice a fast one, and one moment with fire up makes it pay as a fast one; the main loop makes 50
//   passes in 100 frames; the pattern of each level's claims has the number of the tune at its end;
//   lives earned at five lives are kept; the Fuse goes on burning at level 11 and goes out at level 10;
//   after a death the Qix's trail is off the screen and still in its table.
// - On the stage: the same slow, fast and mixed lines give the game's points, and the three moments of
//   play that Discoveries plays again end as the page says.
// - On chance from many seeds: how the Sparx choose at a fork, and when a line of the trail kills as it
//   is wiped.
// - The four loading pictures are those of the disk (their SHA-256).
//   node games/c64/qix/test_stage.js
const path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname); globalThis.window = globalThis; g.lib('c64');
let fails = 0; const T0 = Date.now();
const check = (ok, what) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + what + ' (' + ((Date.now() - T0) / 1000).toFixed(0) + ' s)'); };
const blocks = page => [...g.read(page).matchAll(/^\/\* (port\/\S+\.js) \*\/$/gm)].map(m => m[1]);
const GIVES = { 'port/src/core.js': 'QixPort', 'port/page/stage.js': 'QixStage', 'port/page/scenes-how.js': 'QixHow', 'port/page/scenes-discoveries.js': 'QixDiscoveries', 'port/page/scenes-more.js': 'QixMore' };
for (const p of ['discoveries.html', 'graphics.html']) for (const b of blocks(p)) if (!GIVES[b] || !globalThis[GIVES[b]]) g.run(p, b, GIVES[b] || 'QixGroups');
const S = QixStage, { UP, DOWN, LEFT, RIGHT, FIRE } = S, RAM = g.listing().ram, lib = require('./port/test/lib.js');

// ---- the game's own code
function machine(seed) {
  const m = lib.boot(), M = m.ram; Object.assign(m.hooks, lib.hooks(seed, lib.newLog()));
  const o = { m, M, each: null, f(n = 1, bits = 0) { for (; n; n--) { m.joy = 0x1F & ~bits; m.runFrames(1); if (o.each) o.each(); } }, until(c, most = 3000, bits = 0) { while (!c() && most--) o.f(1, bits); return most >= 0; } };
  o.until(() => M[0xFFFF] === 0x82 && M[0x1881], 600); o.f(120); o.f(8, FIRE); o.until(() => M[0x8256] === 0x0A, 400); o.f(30); o.f(8, FIRE); o.until(() => M[0xFFFF] === 0x83 && m.passes > 3, 1500);
  return o;
}
const BOX = [[UP, 20], [RIGHT, 34], [DOWN, 99]], n24 = (M, a) => M[a] | M[a + 1] << 8 | M[a + 2] << 16;
{
  const pays = {};
  for (const [kind, up] of [['slow', () => false], ['fast', () => true], ['one moment', n => n > 40 && n < 49]]) {
    const o = machine(1), M = o.M; let n = 0, at = null, leg = 0; o.f(40); o.each = () => { if (!M[0x0A]) M[0xA4] = 0x60; }; o.f(4, UP | FIRE);
    at = [67, 198];
    for (let k = 0; k < 1500 && !n24(M, 0x1560); k++) { const L = BOX[leg], d = S.STEP[L[0]]; if ((M[0x31] - at[0]) * d[0] + (M[0x32] - at[1]) * d[1] >= L[1]) { leg++; at = [M[0x31], M[0x32]]; continue; } o.f(1, L[0] | (up(++n) ? 0 : FIRE)); }
    pays[kind] = n24(M, 0x1560);
  }
  check(pays.slow > 0 && pays.slow === 2 * pays.fast && pays['one moment'] === pays.fast, 'the game pays ' + pays.slow + ' for a slow line, ' + pays.fast + ' for a fast one and ' + pays['one moment'] + ' for a slow one with a moment\'s fire up');
}
{
  const o = machine(3); o.f(60); const p = o.m.passes; o.f(200);
  check(Math.abs(o.m.passes - p - 100) <= 2, (o.m.passes - p) + ' passes in 200 frames');
}
{
  const { run } = require('./port/test/lockstep.js'); let same = 0, n = 0, step = true;
  for (const seed of [1, 2]) {
    let pat = null, was = 0;
    const r = run({ kind: 'levels', seed, frames: 11000, port: QixPort, onFrame: (f, m) => { const M = m.ram;
      if (M[0xFFFF] === 0x83 && m.passes > 3) for (let k = 0; k < 10; k++) if ([...Array(16).keys()].every(i => M[0x02A1 - i] === M[0x1000 + 16 * k + i] && M[0x02B1 - i] === M[0x10B0 + 16 * k + i])) pat = k;
      if (M[0xFFFF] === 0x16 && was !== 0x16) { n++; if (M[0x1880] === pat) same++; } was = M[0xFFFF]; } });
    step = step && r.res.ok;
  }
  check(step && n >= 4 && same === n, 'the pattern of the claims names the tune at the end of ' + same + ' of ' + n + ' levels');
  const st = S.create(RAM, { seed: 5 }), P = st.P, M = st.M; st.level(1); const off = [];
  for (let l = 0; l < 90; l++) { P.fill_pattern_pick(); const k = [...Array(10).keys()].find(k => [...Array(16).keys()].every(i => M[0x02A1 - i] === M[0x1000 + 16 * k + i] && M[0x02B1 - i] === M[0x10B0 + 16 * k + i])); if (P.next_tune() !== k) off.push(l); }
  check(off.length === 9 && off.every((x, i) => !i || x - off[i - 1] === 9), 'and fails on one level in nine, as the list is shuffled again');
}
{
  const o = machine(2), M = o.M; o.f(20); M[0x026E] = 5; M[0x1560] = 0x60; M[0x1561] = 0xEA; M[0x1562] = 0; const got = [];
  for (let k = 0; k < 2; k++) { o.until(() => M[0x32] < 190, 200, UP | FIRE); o.until(() => M[0x1E] & 0x80, 2000); o.f(400); got.push(M[0x026E]); }
  check(got.join() === '5,4', 'with five lives and 60,000 points, two deaths leave ' + got.join(' and then ') + ' lives');
}
{
  const out = {};
  for (const lv of [10, 11]) {
    const o = machine(5), M = o.M; M[0xB7] = lv; o.f(10); o.each = () => { M[0xA4] = 0x60; M[0x9122] = 0x20; }; o.f(1);
    o.until(() => M[0x32] <= 150, 900, UP | FIRE); for (let i = 0; i < 60 && !M[0x155B]; i++) o.f(2); const lit = M[0x155B]; o.f(4);
    const y = M[0xADE9]; o.f(8, UP); const y1 = M[0xADE9]; o.f(40, UP); out[lv] = lit && !(M[0x1E] & 0x80) ? [y1 - M[0xADE9], M[0x155B] >> 7] : null; }
  check(out[10] && out[11] && out[10].join() === '0,0' && out[11].join() === '40,1', 'moving on puts the Fuse out on level 10; on level 11 it burns ' + (out[11] || [])[0] + ' pixels in 20 passes');
}
{
  let kept = 0, gone = 0;
  for (const seed of [1, 2, 3]) {
    const o = machine(seed), M = o.M; o.f(120); const slot = i => [M[0x21E + i], M[0x228 + i], M[0x232 + i], M[0x23C + i]];
    const on = (x, y) => { const p = (M[0x123B + y] | M[0x1303 + y] << 8) + (M[0x13CB + x] | M[0x146B + x] << 8) & 0x1FFF; return (M[0xE000 + p] >> 6 - 2 * (x & 3) & 3) === 2; };
    o.until(() => M[0x32] < 196, 200, UP | FIRE); o.until(() => M[0x1E] & 0x80, 2000); const was = [0, 1, 2, 3, 4, 5, 6, 7].map(slot), p = o.m.passes; o.until(() => o.m.passes > p + 1, 2000);
    was.forEach((l, i) => { if (slot(i).join() === l.join()) { kept++; if (!on(l[0], l[1])) gone++; } });
  }
  check(kept >= 12 && gone > kept * 0.6, 'after a death ' + kept + ' of 24 slots of the trail keep their lines, ' + gone + ' of them off the screen');
}

// ---- the stage
{
  const pay = up => { const st = S.create(RAM, { seed: 7 }); st.P.stop = function* () { for (;;) yield { frames: 1 }; }; st.level(1); Object.assign(st.cast, { qix: false, enemies: false, fuse: false, timer: false }); st.qix(1, 20, 30, 30, 42); st.put(67, 198); st.on = s => (s === 'fill_done' ? 'stop' : undefined); let n = 0; const go = QixHow.drawn(st, BOX, () => !up(++n)); for (let i = 0; i < 1200 && st.state !== 'stop'; i++) st.frame(go()); return st.score; };
  const [a, b, c] = [pay(() => false), pay(() => true), pay(n => n > 40 && n < 49)];
  check(a > 0 && a === 2 * b && c === b, 'the stage pays ' + [a, b, c].join(', ') + ' for the same three lines');
}
{
  const D = QixDiscoveries, play = (name, fix) => S.replay(RAM, D.MOMENTS[name], fix), to = (st, n) => { while (st.at0 < n) st.next(); return st; };
  const a = to(play('ghost'), 261), seen = D.unseen(a).length; let at = 0; while (a.state === 'level_loop' && a.at0 < 300) a.next(); at = a.at0;
  check(seen >= 6 && a.state === 'life_lost' && at === 275 && Math.abs(a.M[0x0287] - a.M[0x31]) > 30, 'the unseen lines: ' + seen + ' at the start of the life, and a death with the Qix ' + Math.abs(a.M[0x0287] - a.M[0x31]) + ' pixels away');
  const b = play('jump'), M = b.M; let far = 0, old = null, hit = false;
  while (b.at0 < 290) { const was = [M[0x0287], M[0x0289]], i = M[0xB5], o = [M[0x021E + i], M[0x0228 + i]]; b.next(); const d = Math.abs(M[0x0287] - was[0]) + Math.abs(M[0x0289] - was[1]); if (b.at0 > 230 && d > far) { far = d; hit = M[0x0287] === o[0] && M[0x0289] === o[1]; } }
  check(far > 80 && hit, 'the jump back: ' + far + ' pixels, on to the oldest line of the trail');
  const right = st => { const f = st.P.qix2_check_line, M = st.M; st.P.qix2_check_line = () => { const x = M[0x028A]; M[0x028A] = M[0x028E]; f(); M[0x028A] = x; }; };
  const c = play('slip'), d = play('slip', right), q = st => [0, 1, 2, 3].map(i => st.M[0x028B + i]).join(); let part = 0;
  while (c.at0 < 290) { c.next(); d.next(); if (!part && q(c) !== q(d)) part = c.at0; }
  check(part > 252 && part < 270, 'the second Qix parts from the corrected one at frame ' + part);
}
{
  // the Sparx at every fork of the edge, and a wiped line of the trail that kills, in play by the page's
  // own player
  const TURN = { [UP]: [LEFT, UP, RIGHT], [DOWN]: [RIGHT, DOWN, LEFT], [LEFT]: [DOWN, LEFT, UP], [RIGHT]: [UP, RIGHT, DOWN] };
  let forks = 0, chosen = 0, near = 0, hand = 0, wiped = 0, fresh = 0, steps = 0; const random = Math.random;
  for (let seed = 1; seed <= 60; seed++) {
    let s = seed * 7919; Math.random = () => { s = Math.imul(s, 1103515245) + 12345 >>> 0; return (s >>> 8) / 16777216; };
    const st = S.create(RAM, { seed }), M = st.M, P = st.P; let looked = false, q = 0, born = 0;
    const choose = P.walk_choose; P.walk_choose = () => { looked = true; return choose(); };
    for (const [name, first] of [['walker_step_cw', 0], ['walker_step_ccw', 2]]) { const f = P[name]; P[name] = dir => {
      const x = M[0x88], y = M[0x89], open = TURN[dir].map((d, i) => { const X = x + S.STEP[d][0], Y = y + S.STEP[d][1]; return { i, d, on: X > 0 && X < 136 && Y > 9 && Y < 199 && st.at(X, Y) === 3, far: Math.abs(X - M[0x0210]) + Math.abs(Y - M[0x0211]) }; }).filter(o => o.on);
      looked = false; const r = f(dir); steps++;
      if (open.length > 1) { const took = open.find(o => o.d === r); forks++; if (looked) { if (took) { chosen++; if (took.far === Math.min(...open.map(o => o.far))) near++; } } else if (took && took.i === (first ? Math.max(...open.map(o => o.i)) : Math.min(...open.map(o => o.i)))) hand++; }
      return r; }; }
    const step = P.qix_step; P.qix_step = () => { q++; step(); };
    const op = P.pixel_op; P.pixel_op = (x, y) => { const w = M[0x1E], r = op(x, y); if (!w && M[0x1E] && !(M[0x4E] & 0x80)) { wiped++; if (q - born <= (M[0xBB] & 0x80 ? 16 : 8)) fresh++; } return r; };
    st.on = t => { if (t === 'life_lost') M[0x026E] = 3; if (t === 'level_loop') born = q; if (t === 'level_end') return 'fill_done'; };
    const bot = S.box(st, { deep: 120, wide: 100 }); st.level(1 + seed % 8); for (let i = 0; i < 8000; i++) st.frame(bot());
  }
  Math.random = random;
  check(forks > 300 && hand / (forks - chosen) > 0.8 && chosen / forks < 0.35 && near / chosen > 0.6, 'the Sparx took ' + forks + ' forks: ' + hand + ' by the hand they keep to, ' + chosen + ' by looking for the Qix, ' + near + ' of those towards it');
  check(wiped > 10 && fresh / wiped > 0.85, wiped + ' deaths by a line being wiped, ' + fresh + ' of them in the first eight steps of a life');
}
{
  const text = /<script type="application\/json" id="qix-loading">([^<]*)<\/script>/.exec(g.read('graphics.html'))[1];
  const got = JSON.parse(text).map(t => crypto.createHash('sha256').update(QixMore.unpack(t)).digest('hex').slice(0, 16));
  check(got.join() === '9f6a4a9c05c3e517,30d292c624661103,f0e933b4bdf626ad,f01a218a01e28f71', 'the four loading pictures are the disk\'s');
}
console.log(fails ? fails + ' failures' : 'ok');
process.exit(fails ? 1 : 0);
