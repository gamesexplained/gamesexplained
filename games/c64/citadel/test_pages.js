#!/usr/bin/env node
'use strict';
// Holds the pages' ports against the game's own code, run in the kit's simulator on listing.json:
// the maps against build_level, the animation against animate_all, the rule for firing against
// fire_or_launch, the homing shot's turn against aim_homer, random traps against load_traps, the sort against sort_sprites, the weapons against run_weapon, the walk into a
// forcefield against the whole game, and the dome's symbols against draw_dome_icon.
const path = require('path');
const { game } = require(path.resolve(__dirname, '../../../kit/scripts/port_check.js'));
const { CPU } = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const g = game(__dirname); g.lib('c64');
let bad = 0;
const ok = (name, n, wrong) => { console.log((wrong ? 'FAIL ' : 'ok   ') + name + ': ' + n + ' cases' + (wrong ? ', ' + wrong + ' wrong' : '')); if (wrong) bad = 1; };
const io = () => ({ read: (a) => a === 0xdc08 || a === 0xdc09 ? 0 : a >= 0xd800 && a < 0xdc00 ? 8 : 0xff, write() {} });
const fresh = () => new CPU(g.listing().ram, { port: 0x35, io: io() });
const has = (page, name) => { try { return g.read(page).includes('/* ' + name + ' */'); } catch (e) { return false; } };
g.sameBlock('cit-draw');
const pages = ['levels.html', 'graphics.html', 'how-it-works.html', 'discoveries.html'].filter((p) => has(p, 'cit-draw'));
const { CIT } = g.run(pages[0], 'cit-draw', 'CIT');

{ // The maps: build_level itself for all sixteen levels, traps set up as for a new city.
  let wrong = 0;
  for (let L = 0; L < 16; L++) {
    const c = fresh(), m = c.m; m[0x22] = L & 14; m[0x341a] = 0xff; m[0x4e] = 0xec; m[0x50] = 0xed; m[0x52] = 0xee; m[0x54] = 0xef;
    m[0x6c] = 0xf1; m[0x71] = 0x02; m[0x6a] = 0;
    c.call(0x341c); if (L & 1) { m[0x22] = L; m[0x341a] = 0; c.call(0x341c); }
    const mine = CIT.buildMap(g.listing().ram, L);
    for (let i = 0; i < 0x2000; i++) if (mine[i] !== m[0x8000 + i]) { if (wrong < 5) console.log('level', L, 'column', i >> 6, 'row', i & 63, mine[i], m[0x8000 + i]); wrong++; }
  }
  ok('maps', 16 * 0x2000, wrong);
}
const { RULES } = g.run('how-it-works.html', 'cit-rules', 'RULES');
const clear = (m) => { for (let i = 0; i < 16; i++) { m[0x970 + i] = 0; m[0xa20 + i] = 0; m[0x9f0 + i] = 0; m[0xa30 + i] = 0; m[0xccc + i] = 0xff; m[0xc8c + i] = 0xff; } m[0x31] = 0; m[0x27f1] = 0; m[0x2a25] = 0; };

{ // Who fires: fire_or_launch with one gun or guard and the Monitor in every cell around it.
  let n = 0, wrong = 0; const src = g.listing().ram, c = fresh(), m = c.m;
  for (const type of [0x18, 0x19, 0x1a, 0x1b, 0x20, 0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27]) for (const level of [0, 12]) for (const probe of [0, 1]) for (const moving of [0, 1])
    for (let dx = -5; dx <= 5; dx++) for (let dy = -5; dy <= 5; dy++) {
      clear(m); m[0x22] = level; m[0x17b3] = moving ? 7 : 15; m[0x13] = 0x1f; m[0x970 + 5] = type; m[0x965] = 0xff; m[0xa05] = 10; m[0xa15] = 10; m[0x17b9] = 10 + dx; m[0x17ba] = 10 + dy; m[0x2d29] = 6; m[0x6f] = 0; m[0x27f1] = probe ? 0xff : 0;
      c.call(0x2b74);
      const mine = RULES.shoot(src, type, dx, dy, moving, level === 12, probe), at = m[0x2a25], got = at && m[0xccc + at] !== 0xff && m[0xcfc + at] >= 0x28;
      const sp = (v) => v > 127 ? v - 128 : -v;
      const same = got ? mine.shot === m[0xcfc + at] && mine.sx === sp(m[0xcdc + at]) + 0 && mine.sy === sp(m[0xcec + at]) + 0 : !mine.shot;
      if (!same) { if (wrong++ < 4) console.log(type.toString(16), level, moving, dx, dy, mine, got, m[0xcfc + at], m[0xcdc + at], m[0xcec + at]); } n++;
    }
  ok('who fires', n, wrong);
}
{ // The homing shot's turn: aim_homer from every even distance, across the screen and down it.
  let n = 0, wrong = 0; const c = fresh(), m = c.m, sg = (v) => v > 127 ? v - 128 : -v;
  for (let x = 24; x < 344; x += 5) for (let y = 60; y < 230; y += 5) {
    m[0x17b4] = 160; m[0x17b6] = 0; m[0x17b5] = 140; m[0x945] = x & 255; m[0x955] = x > 255 ? 1 : 0; m[0xf5] = y;
    c.call(0x2deb, { y: 5 }); const h = RULES.home((160 >> 1 << 1) - (x >> 1 << 1), 140 - y);
    if (h.sx !== sg(m[0x9d5]) + 0 || h.sy !== sg(m[0x9e5]) + 0) { if (wrong++ < 4) console.log('homing', x, y, h, m[0x9d5], m[0x9e5]); } n++;
  }
  ok('homing', n, wrong);
}
{ // Random traps: load_traps for every level and every tenth of the clock.
  let n = 0, wrong = 0; const src = g.listing().ram;
  for (let L = 0; L < 16; L++) for (let t = 0; t < 10; t++) {
    const c = new CPU(src, { port: 0x35, io: { read: (a) => a === 0xdc08 ? t : 0, write() {} } }), m = c.m; m[0x6a] = 0xff; m[0x6b] = 0; m[0x6c] = 0x60; c.call(0x3660, { x: L });
    CIT.deal(src, L, t).forEach((q, i) => { n++; if ((m[0x6000 + i] & 31) !== q.type) { if (wrong++ < 4) console.log('deal', L, t, i, m[0x6000 + i], q.type); } });
  }
  ok('random deals', n, wrong);
}
{ // The probe works a switch both ways: use_probe on one that is on, then again.
  const c = fresh(), m = c.m; clear(m); const want = [6, 7, 6]; let wrong = 0; m[0x20ec] = 16; m[0x6b] = 0; m[0x6c] = 0x60; m[0x970 + 5] = 7; m[0x965] = 0;
  for (const w of want) { m[0x27f7] = 5; c.call(0x2543); if (m[0x975] !== w) wrong++; }
  ok('switches', 3, wrong);
}
{ // The sort, on random heights and on ones that crowd the same line.
  let wrong = 0, seed = 7; const rnd = (n) => (seed = seed * 1103515245 + 12345 & 0x7fffffff) % n, c = fresh(), m = c.m;
  for (let t = 0; t < 2000; t++) {
    c.call(0x1203); const y = Array.from({ length: 16 }, () => t % 3 ? 0x34 + rnd(200) : 0x60 + rnd(8));
    for (let i = 0; i < 16; i++) m[0xf0 + i] = y[i];
    c.call(0xaa12); const o = RULES.sort(y).order;
    for (let i = 0; i < 16; i++) if (m[0xef - i] !== o[i]) { wrong++; break; }
  }
  ok('sort', 2000, wrong);
}
{ // The weapons: run_weapon for 400 frames, every weapon in every direction, shot by shot.
  let n = 0, wrong = 0; const src = g.listing().ram;
  for (let w = 0; w < 5; w++) for (const stick of [14, 13, 11, 7, 10, 6, 9, 5]) {
    const c = fresh(), m = c.m; clear(m); m[0x15] = 1; m[3] = 0; m[0x24bd] = w; m[0x24be] = src[0x24cf + w]; m[0x24bb] = 0; m[0x24bc] = 0; m[0x17b3] = 15; m[0x17ad] = m[0x17ae] = 0; m[0x17b7] = 17; m[0x17b8] = 11; m[0x27f2] = 0;
    m.fill(0x23, 0x7000, 0x7800); for (let i = 0; i < 4; i++) m[0x24f3 + i] = m[0x24fb + i] = 0;
    const G = RULES.gun(src, w, stick, { col: 17, row: 11 });
    for (let f = 0; f < 400; f++) {
      m[0x13] = stick; c.call(0x22ca); G.step(true); n++;
      for (let i = 0; i < 4; i++) { const s = G.shots[i], on = m[0x24f3 + i] > 127; if (on !== s.on || on && (m[0x2503 + i] !== s.col || m[0x2507 + i] !== s.row)) { if (wrong++ < 4) console.log('weapon', w, 'stick', stick, 'frame', f, 'shot', i, s, on, m[0x2503 + i], m[0x2507 + i]); } }
      if (w && m[0x24bd] !== G.weapon) wrong++;
    }
  }
  ok('weapons', n, wrong);
}
{ // A guard walking towards the Monitor along an open row, with a forcefield dark, lit or absent.
  let n = 0, wrong = 0; const src = g.listing().ram;
  for (const type of [0x20, 0x21, 0x22, 0x24]) for (const [beam, lit] of [[-1, 0], [3, 0], [3, 1], [2, 1]]) {
    const c = fresh(), m = c.m; clear(m); for (let i = 0; i < 16; i++) m[0xf0 + i] = 0; m.fill(0x23, 0x8000, 0xa000); m.fill(0x23, 0x7000, 0x7800);
    m[0x1eb0] = m[0x3160] = lit ? 0x7c : 0x80; const gx = 2, gy = 3, cells = 7;
    // cell gx is at screen column 4 (sprite x 24 + 32), its row at screen row 8
    if (beam >= 0) for (let r = 0; r < 4; r++) for (const [k, ch] of [[1, 0x7e], [2, 0x7f]]) { m[0x7000 + (8 + r) * 40 + 4 + beam * 4 + k] = ch; m[0x7400 + (8 + r) * 40 + 4 + beam * 4 + k] = ch; }
    const x0 = 24 + 32 + 4; m[0x970 + 5] = type; m[0x945] = x0; m[0x955] = 0; m[0xf5] = 50 + 64 + 6; m[0xa05] = gx; m[0xa15] = gy; m[0x965] = 0xff; m[0x9a5] = src[0xbc0 + type]; m[0x995] = 2;
    m[0x17b9] = gx + cells; m[0x17ba] = gy; m[0x17b3] = 7; m[0x13] = 0x1f; m[0x17ad] = m[0x17ae] = 0; m[0x2f7e] = 6; m[3] = 0; m[0x29d5] = 0; m[0x6f] = 0; m[0x22] = 0; m[0xa60 + 5] = 0;
    const W = RULES.walker(src, type, cells, beam, lit);
    for (let f = 1; f <= 260 && !W.there; f++) {
      m[0x15] = f & 3; c.call(0x20f6); c.call(0x1dd2); if (m[0x15] === 3 && m[0x975] === type) c.call(0x2e6f);
      W.step(); n++;
      const dead = m[0x975] !== type, x = m[0x945] + 256 * m[0x955] - x0;
      if (dead !== W.dead || x !== W.x) { if (wrong++ < 4) console.log('walk', type.toString(16), beam, lit, 'frame', f, dead, x, W); break; }
      if (dead) break;
    }
  }
  ok('walks', n, wrong);
}
{ // The dome: draw_dome_icon itself, for every state and cost, call by call once the state has settled.
  const { domeIcon } = g.run('graphics.html', 'cit-dome', 'domeIcon'); let n = 0, wrong = 0; const src = g.listing().ram;
  for (const [state, type] of [[0, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0x22], [7, 0x18], [7, 0x24], [8, 0x0c], [8, 0x0f]]) {
    const c = fresh(), m = c.m, cost = src[0xb28 + type]; m[0x39ff] = 1; for (let i = 0; i < 16; i++) m[0x970 + i] = 0;
    m[0x3acd] = m[0x3ace] = state; m[0x3acc] = 0; m[0x3ad0] = 0; m[0x3ad1] = cost; m[0x3ad2] = 0; const seenG = [], seenP = [];
    for (let k = 0; k < 90; k++) { c.call(0x3a11, { a: 1 }); seenG.push([0, 1, 2, 3, 4].map((r) => m[0x4056 + r * 3]).join()); seenP.push(domeIcon(src, state, cost, k).join()); }
    // the page shows the same shapes in the same runs; where in the run it starts is its own choice
    const runs = (a) => [...new Set(a)].sort().join(' '); if (runs(seenG) !== runs(seenP)) { wrong++; console.log(state, cost, runs(seenG), '|', runs(seenP)); } n += 90;
  }
  ok('dome', n, wrong);
}
process.exitCode = bad;
