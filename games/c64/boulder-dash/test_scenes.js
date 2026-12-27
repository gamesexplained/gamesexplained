#!/usr/bin/env node
// Holds reference/bd-scenes.js, the cave pieces the Gameplay and Discoveries figures draw, to the
// game: each piece is set up again here, update_pass ($8171) is run over it on the kit's 6502 from
// listing.json's bytes, and what the pass leaves must be what the figures show.
//   node games/c64/boulder-dash/test_scenes.js
// The map is 40 by 22 cells at $0850 (row r, column c at $0850 + 40r + c); update_pass visits rows
// 1 to 21, and $8198 is the top of its loop over the cells (zpa_92 row, zpa_91 column).
'use strict';
const fs = require('fs'), path = require('path');
const { CPU } = require(path.resolve(__dirname, '../../../kit/cpu/cpu6502.js'));
const L = JSON.parse(fs.readFileSync(path.join(__dirname, 'listing.json')));
const BASE = new Uint8Array(65536), LAB = {};
for (const r of L.records) { if (r.b) BASE.set(r.b, r.a); if (r.l) LAB[r.l] = r.a; }
const BD = new Function(fs.readFileSync(path.join(__dirname, 'reference/bd-scenes.js'), 'utf8') + '; return BD_SCENES;')();
const MAP = 0x0850, W = 40;
let bad = 0;
const fail = (...w) => { bad++; console.log('FAIL', ...w); };
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

function machine(delay = 0) {
  const m = Uint8Array.from(BASE);
  m[0xFC] = 0; m[0xFB] = 0;                     // no key pressed
  m[0x5D] = 1;                                  // cave A: 21 rows
  m[0x9C] = delay;                              // the level's delay count
  m[0x8D] = 0;                                  // the magic wall dormant
  m[0x95] = 0; m[0x93] = 0; m[0x94] = 1;        // the cave's opening over, in play
  m[0x96] = 0; m[0x97] = 0;
  m[0xDC00] = 0xFF; m[0xDC01] = 0xFF;           // joystick and fire released
  return { m, cpu: new CPU(m, { port: 0x34 }) };
}
function cave(rows, at) {                       // dirt inside steel, with rows placed at (row, col)
  const key = { '#': 7, '.': 1, ' ': 0, 'W': 3, 'O': 0x10, 'F': 0x08, 'B': 0x30 };
  const c = new Uint8Array(880);
  for (let r = 0; r < 22; r++) for (let x = 0; x < W; x++) c[r * W + x] = (r === 0 || r === 21 || x === 0 || x === 39) ? 7 : 1;
  rows.forEach((s, r) => [...s].forEach((ch, x) => { c[(at[0] + r) * W + at[1] + x] = key[ch]; }));
  return c;
}
function win(m, r0, c0, h, w) { const o = []; for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) o.push(m[MAP + (r0 + r) * W + c0 + c]); return o; }
function pass(M, hooks = {}) {
  const seen = [], c0 = M.cpu.cycles;
  M.cpu.call(LAB.update_pass, {}, { maxSteps: 3e6, hooks: Object.assign({ 0x8198: () => seen.push([M.m[0x92], M.m[0x91]]) }, hooks) });
  return { cycles: M.cpu.cycles - c0, seen };
}

// Discoveries #wall-dead: a boulder lands on the magic wall and the pass stops at its cell
{
  const rows = ['##############', '#   O      . #', '#       O    #', '#         .. #', '#WWWWWWWWWWWW#',
    '#    O       #', '#       F    #', '#  O    ###  #', '#      #   ..#', '##############'];
  const M = machine(12); M.m.set(cave(rows, [1, 1]), MAP);
  const H = rows.length, Wd = rows[0].length, full = [];
  let before = win(M.m, 1, 1, H, Wd), cut = null;
  for (let k = 0; k < 12; k++) {
    const r = pass(M);
    if (r.seen.length === 840) full.push(r.cycles);
    else if (!cut) {
      const seen = new Set(r.seen.map(([y, x]) => y * W + x)), skipped = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < Wd; x++) if (!seen.has((1 + y) * W + 1 + x)) skipped.push(y * Wd + x);
      const last = r.seen[r.seen.length - 1];
      cut = { before, after: win(M.m, 1, 1, H, Wd), cycles: r.cycles, skipped, stop: [last[0] - 1, last[1] - 1] };
    }
    before = win(M.m, 1, 1, H, Wd);
  }
  const w = BD.wall;
  if (!cut) fail('wall: no pass stopped early');
  else {
    if (!same(cut.before, w.before) || !same(cut.after, w.after)) fail('wall: the cave before or after the cut pass differs');
    if (!same(cut.skipped, w.skipped)) fail('wall: the skipped cells differ');
    if (!same(cut.stop, w.stop)) fail(`wall: the pass stops at ${cut.stop}, the figure says ${w.stop}`);
    if (cut.cycles !== w.cut_cycles) fail(`wall: the cut pass takes ${cut.cycles} cycles, the figure says ${w.cut_cycles}`);
  }
  const mean = Math.round(full.reduce((a, b) => a + b, 0) / full.length);
  if (mean !== w.full_cycles) fail(`wall: a whole pass takes ${mean} cycles, the figure says ${w.full_cycles}`);
}

// Discoveries #handled: every frame of the stepper is a state the scan passes through, in order
{
  const rows = ['#####', '# O #', '#   #', '#   #', '#####'];
  const M = machine(); M.m.set(cave(rows, [3, 3]), MAP);
  const states = [win(M.m, 3, 3, 5, 5)], note = () => states.push(win(M.m, 3, 3, 5, 5));
  for (let p = 0; p < 2; p++) pass(M, { 0x8198: note, 0x81B9: note });
  let at = 0;
  BD.handled.frames.forEach((f, i) => {
    let k = at; while (k < states.length && !same(states[k], f.map)) k++;
    if (k === states.length) fail(`handled: frame ${i + 1} is not a state of the scan after frame ${i}`); else at = k;
  });
}

// Gameplay #creatures: a firefly and a butterfly, 40 passes each
for (const [name, ch] of [['firefly', 'F'], ['butterfly', 'B']]) {
  const rows = ['##########', '#   #    #', '#   #    #', '#        #', '#      ###', '#' + ch + '       #', '##########'];
  const M = machine(); M.m.set(cave(rows, [2, 2]), MAP);
  const frames = [win(M.m, 2, 2, 7, 10)];
  for (let k = 0; k < 40; k++) { pass(M); frames.push(win(M.m, 2, 2, 7, 10)); }
  const ref = BD[name].frames;
  const k = frames.findIndex((f, i) => !ref[i] || !same(f, ref[i]));
  if (k >= 0 || ref.length !== frames.length) fail(`${name}: pass ${k} differs from the figure`);
}

// Gameplay #levels: cycles of one pass over a cave of dirt at each level's delay
for (const t of BD.timing) {
  const M = machine(t.delay); M.m.set(cave([], [1, 1]), MAP);
  const c = pass(M).cycles;
  if (c !== t.cycles) fail(`levels: delay ${t.delay} takes ${c} cycles, the page says ${t.cycles}`);
}

console.log(bad ? `${bad} failure(s)` : 'OK - the wall, handled, creature and timing figures match update_pass');
process.exit(bad ? 1 : 0);
