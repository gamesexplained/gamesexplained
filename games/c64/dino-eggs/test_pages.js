#!/usr/bin/env node
'use strict';
// Holds the demonstrations' rules to the game's own code, from listing.json alone. dino-sim runs
// that code on the kit's 6502, so these are checks that the scenes are staged as the game stages
// them, and of every figure the pages state: the distances from which a jump cages a hatchling,
// how long the health clock lasts after one, two and three bites, what boulders hide, which fires
// stop Dino Mom, who a hatchling follows, the levels' contents against their tables, and the
// source text against the machine code it became. dino-sound's sounds must all play and end.
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const assert = require('assert');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js')), kit = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const g = game(__dirname), ram = g.listing().ram;
g.sameBlock('dino-sim'); g.sameBlock('dino-ui');
const { DINO } = g.run('levels.html', 'dino-sim', 'DINO');
const FULL = '##############', scene = (lev, rows, tile, seed) => { const s = DINO.make(ram, kit, seed || 5).level(lev).stage(rows).place(tile); s.pass(2); return s; };
const quiet = (m) => { m[0x204] = 255; m[0x4e] = m[0x50] = m[0x52] = m[0x2e] = m[0x2f] = m[0x30] = m[0x91] = m[0x92] = m[0x93] = 0; };
const baby = (s, kind, x, tile) => { const m = s.m; m[0x54] = kind; m[0x48] = (x + 11) * 2 & 255; m[0x49] = (x + 11) * 2 >> 8; m[0x4e] = m[0x6249 + (tile >> 4)] + 7; m[0x4f] = 0; m[0x5a] = tile; m[0x55] = 0x80; m[0x71] = m[0x72] = m[0x78] = 0; };

// the cage
[[6, 10], [4, 10], [6, 10]].forEach(([lo, hi], kind) => { for (let d = 0; d <= 24; d++) {
  const s = scene(0, [FULL, FULL, FULL, FULL], 0x65); baby(s, kind, s.m[0x15] + d, 0x65); s.m[0x18] = 8; s.m[0x1a] = 0x7f;
  for (let i = 0; i < 22; i++) { s.m[0x5b] = 60; s.m[0x20] = 1; s.pass(); }
  assert.strictEqual(!!s.m[0x71], d >= lo && d <= hi, `kind ${kind} from ${d} pixels`);
} });

// a jump from too far away: Tim lands on a four-legged hatchling, or falls short of it
for (const d of [11, 16, 21, 22, 24]) { const s = scene(0, [FULL, FULL, FULL, FULL], 0x65); quiet(s.m); baby(s, 0, s.m[0x15] + d, 0x65); s.m[0x18] = 8; s.m[0x1a] = 0x7f; let at = 0;
  for (let i = 1; i < 21; i++) { s.m[0x5b] = 60; s.m[0x20] = 1; s.m[0x204] = 255; s.m[0x91] = s.m[0x92] = s.m[0x93] = s.m[0x2e] = s.m[0x2f] = s.m[0x30] = 0; s.pass(); if (!at && s.m[0x2a]) at = i; }
  assert.strictEqual(at > 9, d < 22, `landing from ${d}: ${at}`); }

// Dino Mom's foot: the places that hit Tim, by the rule the page counts them with
for (const x of [0, 1, 20, 80, 150, 156, 157, 159]) { let n = 0; for (let c = 0; c < 29; c++) {
  const s = scene(0, [FULL, FULL, FULL, FULL], 0x65), m = s.m; m[9] = c; m[0x0c] = m[0x0d] = 1; m[0x0a] = 0; let hit = false;
  for (let i = 0; i < 60 && m[0x0d] && !hit; i++) { quiet(m); m[0x15] = x; s.pass(); hit = !!m[0x13]; if (m[0x0c] > 127) break; }
  assert.strictEqual(hit, Math.max(0, 4 * c - 3) < x && x <= 4 * c + 44, `foot ${c}, Tim ${x}`); n += hit; }
  assert.strictEqual(n, { 0: 0, 1: 1, 20: 6, 80: 12, 150: 2, 156: 1, 157: 0, 159: 0 }[x], `foot places at ${x}`); }

// leaving: the boulders fall, each egg they hid costs a point, and only a bare cliff earns the bonus
for (let i = 0; i < 40; i++) for (const n of [0, 3]) { const s = scene(0, [FULL, FULL, FULL, FULL], 0x65, 60 + i), m = s.m; m[0x27] = 4; for (let k = 0; k < n; k++) m[0x512 + k * 3] = 0x11; m.fill(0, 0xd0, 0xd4); m[0x12] = 0x4c; m[0xb0] = 0;
  for (let t = 0; t < 90 && !s.over; t++) { quiet(m); s.pass(); } let eggs = 0; for (let k = 16; k < 128; k++) if (k & 16 && !(m[0x500 + k] & 0xf0)) eggs += m[0x500 + k] >> 2 & 3;
  assert.ok(s.over); assert.strictEqual(((m[0xd2] >> 4) * 10 + (m[0xd2] & 15)) * (m[0xd1] ? -1 : 1), eggs ? -eggs : 10, 'leaving'); }

// wood carried into the warp is lost
{ const s = scene(0, [FULL, FULL, FULL, FULL], 0x65), m = s.m; m[0x1d] = 0x80; m[0x27] = 3; m[0x28] = 0x65; s.cpu.sp = 0xf0; s.cpu.call(0x7000, { x: 0x65 }); assert.strictEqual(m[0x27], 2); }

// the health clock: turns from the bites to zero
for (const [lev, want] of [[0, [393, 197, 99]], [5, [393, 197, 99]], [6, [197, 99, 99]], [9, [197, 99, 99]]]) want.forEach((turns, b) => {
  const s = scene(lev, [FULL, FULL, FULL, FULL], 0x65); quiet(s.m); s.pass(); s.cpu.sp = 0xf0; let t = 0;
  for (let k = 0; k <= b; k++) s.cpu.call(0x1bb2, { a: 9, x: s.m[0x15] - 1, y: s.m[0x17] + 5 });
  assert.ok(s.m[0x2a], 'the bite landed'); while (s.m[0xd4] | s.m[0xd5]) { quiet(s.m); s.pass(); t++; assert.ok(t < 1000); }
  assert.ok(Math.abs(t - turns) <= 4, `level ${lev}, ${b + 1} bites: ${t} turns, not ${turns}`);
});

// boulders: eggs alike, and wood one time in eight when it is short and a fire slot is free
for (const [wood, fires, share] of [[4, 0, 0], [2, 0, 0], [1, 0, 1 / 8], [0, 2, 1 / 8], [1, 3, 0]]) {
  const s = scene(1, [FULL, FULL, FULL, FULL], 0x46), n = [0, 0, 0, 0, 0];
  for (let i = 0; i < 4000; i++) { s.m[0x27] = wood; for (let k = 0; k < 3; k++) s.m[0x21 + k] = k < fires ? 0x60 + k : 0; s.m.fill(0, 0x7d, 0x8d); s.m[0x552] = 0x11; s.cpu.sp = 0xf0; s.cpu.call(0x7116, { x: 0x42 }); const v = s.m[0x552]; n[v & 0x20 ? 4 : v >> 2 & 3]++; }
  assert.ok(Math.abs(n[4] / 4000 - share) < (share ? 0.03 : 1e-9), `wood ${wood}, fires ${fires}: ${n}`);
  for (let k = 0; k < 4; k++) assert.ok(Math.abs(n[k] / 4000 - (1 - share) / 4) < 0.04, `eggs: ${n}`);
}

// Dino Mom's timer against 0, 1 and 2 fires
for (let lev = 0; lev < 10; lev++) for (let fires = 0; fires < 3; fires++) {
  const s = scene(lev, [FULL, FULL, FULL, FULL], 0x65); quiet(s.m); s.m[0x204] = 200;
  for (let i = 0; i < 40; i++) { for (let k = 0; k < fires; k++) { s.m[0x21 + k] = 0x68 + k * 2; s.m[0x508 + 0x60 + k * 2] = 9; s.m[0x578 + k * 2] = 0x25; s.m[0x24 + k] = s.m[0x20] - 9 & 255; } s.pass(); }
  assert.strictEqual(s.m[0x204] === 200, fires >= (lev === 9 ? 2 : 1), `level ${lev}, ${fires} fires`);
}

// a hatchling comes to a Tim on its own ledge, and not across a gap
for (const [rows, comes] of [[FULL, true], ['######..######', false]]) { const s = scene(0, [rows, FULL, FULL, FULL], rows === FULL ? 0x0a : 0x09); s.m[0x28] = s.m[0x16]; baby(s, 0, 20, 0x01); let far = 0; for (let i = 0; i < 200; i++) { s.m[0x204] = 255; s.m[0x2e] = s.m[0x2f] = s.m[0x30] = s.m[0x91] = s.m[0x92] = s.m[0x93] = 0; s.pass(); far = Math.max(far, (s.m[0x48] + s.m[0x49] * 256) / 2 - 11); } assert.strictEqual(far > s.m[0x15] - 4, comes, 'follow: ' + far); }

// the spider hangs from its thread: the page gives the spider's x and its thread's column apart
{ const page = require('fs').readFileSync(path.join(__dirname, 'how-it-works.html'), 'utf8'), [x, col] = [0x94, 0xa4].map((a) => +page.match(new RegExp(`m\\[0x${a.toString(16)}\\] = (\\d+);`))[1]);
  assert.strictEqual(x, ram[0x567a + col - 1], `a spider in column ${col} starts at x ${ram[0x567a + col - 1]}, not ${x}`);
  const s = scene(3, [FULL, '#####.########', '#####.########', FULL], 0x6c), m = s.m; quiet(m); m[0x91] = 13; m[0x94] = x; m[0x97] = 3; m[0xa4] = col;
  for (let i = 0; i < 20; i++) { const y = m[0x91]; quiet(m); m[0x91] = y; s.pass(); }
  const left = (s.vic[10] + (s.vic[16] >> 5 & 1) * 256) - 24, row = 0xa000 + (m[0x29] ? 0x4000 : 0) + 3 * 320, cells = []; for (let c = 0; c < 40; c++) if ([0, 1, 2, 3, 4, 5, 6, 7].filter((l) => (m[row + c * 8 + l] & 0x0c) === 0x0c).length === 4) cells.push(c * 8 + 4);
  assert.ok(cells.some((t) => t >= left + 6 && t <= left + 16), `the thread, at ${cells}, misses the spider at ${left} to ${left + 23}`); }

// every level holds what its row in the tables says
for (let lev = 0; lev < 10; lev++) for (let i = 0; i < 25; i++) { const c = DINO.make(ram, kit, 1000 + lev * 100 + i).level(lev).count(); const hid = c.flower === 'under a boulder' ? 1 : 0; assert.ok(c.boulders - hid >= ram[0x365d + lev] && c.boulders - hid <= ram[0x365d + lev] + 3, `boulders on ${lev}: ${c.boulders}`); assert.ok(lev === 9 ? c.wood === 5 || c.wood === 6 : c.wood === 3 || c.wood === 4, `wood on ${lev}: ${c.wood}`); assert.ok(c.nests <= ram[0x3667 + lev] + 2); }

// the source text: Apple II characters, whose hexadecimal tables are the bytes of the game
let s = ''; for (let a = 0x56d7; a < 0x5ad6; a++) s += ram[a] === 0x8d ? '\n' : String.fromCharCode(ram[a] & 127);
const at = { SXCOL: 0x7c91, CONV: 0x7c95, CGWR: 0x7cb6, CGWL: 0x7cb9, BABWD: 0x7cbc, BABW1: 0x7cbf, FLSHCOL: 0x7cc2, FLSHSC: 0x7cc6, DINOSZ: 0x7cca, 'RED?': 0x7ccd };
for (const [k, a] of Object.entries(at)) { const hex = s.split('\n').find((l) => l.startsWith(k + ' HEX ')).split(' ')[2], got = Buffer.from(ram.subarray(a, a + hex.length / 2)).toString('hex').toUpperCase(); assert.strictEqual(got, hex, k); }

// the sounds
const P = g.run('music.html', 'dino-sound', 'createDriver', 'DINO_TUNES', 'DINO_EFFECTS'), mem = [[0x400, Array.from(ram.subarray(0x400, 0x7f80))]];
for (const list of [P.DINO_TUNES, P.DINO_EFFECTS]) list.forEach((c, i) => {
  const d = P.createDriver({ mem, list }, kit), w = []; d.init(i); let f = 0, on = 0; while (d.playing() && f < 4000) { d.play(); f++; assert.strictEqual(d.times.length * 2, d.writes.length); for (let k = 0; k < d.writes.length; k += 2) { w.push(d.writes[k], d.writes[k + 1]); if (d.writes[k] % 7 === 4 && d.writes[k + 1] & 1) on++; } }
  assert.ok(on && f < 4000, c.name + ' plays and ends');
  if (list === P.DINO_TUNES) { const y = c.calls[0][3], n = []; for (let k = y; ram[0x4635 + k] !== 255; k++) if (ram[0x4635 + k] !== 0x19) n.push(ram[0x475f + ram[0x4635 + k]], ram[0x477d + ram[0x4635 + k]]); const got = []; for (let k = 0; k < w.length; k += 2) if (w[k] < 2) got.push(w[k + 1]); assert.deepStrictEqual(got, n, c.name + ': its notes'); }
});
console.log('OK - the pages\' figures hold in the game\'s own code');
