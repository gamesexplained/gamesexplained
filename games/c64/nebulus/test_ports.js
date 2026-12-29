#!/usr/bin/env node
// Holds the pages' ports to the game's own routines, run on the kit's 6502 over the committed listing:
//   nb-jump (how-it-works.html): nbLeap, a jump, a hop and the fall after them, over 4,000 random maps
//     of ledges, pass by pass, against pogo_move started by jump_begin or hop_begin (angle, height, state).
//   nb-score (discoveries.html): nbScoreAdd against score_add, 30,000 sums for both players, a third
//     of them started just below a multiple of 5,000; every one of $52-$5B.
//   nb-cells (levels.html): nbUnpack against tower_unpack, every cell of the eight towers.
//   nb-tower, on the pages that carry it: one text, and on tower one at camera 992, turn 32 its wall
//     is the 16 characters of brick_rows for that turn.
// Exits 1 on any difference.   node games/c64/nebulus/test_ports.js
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const kit = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname), L = g.listing(), io = { read: () => 0, write: () => {} };
let seed = 12345, bad = 0;
const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 16;
const fail = (...w) => { if (bad++ < 10) console.log('DIFFERS', ...w); };

const { nbLeap } = g.run('how-it-works.html', 'nb-jump', 'nbLeap');
const ends = {};
for (let k = 0; k < 4000; k++) {
  const m = L.ram.slice(), map = new Set(), col = rnd() & 15, dens = [0.1, 0.25, 0.4][k % 3];
  m.fill(0, 0x200, 0x1200);
  for (let r = 0; r < 14; r++) for (let c = 0; c < 16; c++) if ((rnd() % 1000) / 1000 < dens && r !== 1) map.add(c + ',' + r);
  map.add(col + ',1');
  const a = (col * 8 + 2 + rnd() % 5) & 127, dir = rnd() & 1 ? 1 : -1, hop = rnd() % 4 === 0;
  for (let r = 2; r < 6; r++) for (let c = -1; c < 2; c++) map.delete(((col + c) & 15) + ',' + r);
  for (const q of map) { const [c, r] = q.split(',').map(Number); m[(c + 2) * 256 + r] = 0x81; }
  const cpu = new kit.CPU(m, { port: 0x35, io });
  m[0xC6] = a; m[0xC7] = 8; m[0xC8] = 0; m[0xCB] = dir > 0 ? 0x80 : 0; m[0x67] = 0; m[0x24] = dir & 255; m[0x25] = m[0x26] = m[0x27] = m[0xCC] = 0;
  cpu.call(hop ? 0x8FAD : 0x8F90); m[0x24] = 0;
  const p = nbLeap((c, r) => map.has(c + ',' + r), a, 8, dir, hop);
  for (const s of p) { cpu.call(0x8DD4); if (m[0xC6] !== s.a || (m[0xC7] | m[0xC8] << 8) !== s.h || m[0xCD] !== s.state) { fail('leap', k, s, m[0xC6], m[0xC7], m[0xCD]); break; } }
  const e = p[p.length - 1].state; ends[e] = (ends[e] || 0) + 1;
}
if (!(ends[0] > 500 && ends[8] > 500)) fail('leaps end', ends);

const { nbScoreAdd } = g.run('discoveries.html', 'nb-score', 'nbScoreAdd');
let lives = 0;
{ const m = L.ram.slice(), cpu = new kit.CPU(m, { port: 0x35, io }), bcd = () => (rnd() % 10) << 4 | rnd() % 10;
  for (let k = 0; k < 30000; k++) {
    const p = rnd() & 1, b = [rnd() % 9, rnd() % 9]; for (let i = 0; i < 8; i++) b.push(bcd());
    if (k % 3 === 0) { b[3 + 4 * p] = k & 1 ? 0x49 : 0x99; b[2 + 4 * p] = 0x90 | b[2 + 4 * p] & 15; }
    const lo = [0x10, 0x25, 0x50, 0x75, 0][rnd() % 5], hi = lo ? 0 : 1, mine = b.slice();
    b.forEach((v, i) => { m[0x52 + i] = v; }); m[0x51] = p; cpu.call(0xB5A1, { x: lo, y: hi });
    if (nbScoreAdd(mine, p, lo, hi)) lives++;
    if (mine.some((v, i) => v !== m[0x52 + i])) fail('score', p, b, lo, hi, mine);
  } }
if (lives < 5000) fail('lives', lives);

const { nbUnpack } = g.run('levels.html', 'nb-cells', 'nbUnpack');
g.sameBlock('nb-tower');
const { NbTower } = g.run('how-it-works.html', 'nb-tower', 'NbTower');
const T = NbTower(L.ram, kit); let cells = 0;
for (let n = 0; n < 8; n++) {
  T.select(n); const rows = nbUnpack(L.ram, n);
  if (rows.length !== T.height) fail('height', n);
  rows.forEach((row, r) => row.forEach((v, c) => { if (v) cells++; if (v !== T.cell(c, r)) fail('cell', n, r, c, v, T.cell(c, r)); }));
}
T.select(0).draw(992, 32);
const wall = T.bytes ? 0 : [...T.ram.subarray(0x70D4 + 11 * 40, 0x70E4 + 11 * 40)], str = (o) => [...L.ram.subarray(0xCE00 + o, 0xCE10 + o)];
if (![0, 64].some((o) => String(str(o)) === String(wall))) fail('wall', wall);
if (bad) { console.log(bad, 'differences'); process.exit(1); }
console.log('OK - 4000 leaps', JSON.stringify(ends), '30000 sums with', lives, 'lives,', cells, 'cells, the wall');
