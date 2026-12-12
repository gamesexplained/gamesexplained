'use strict';
// The war's routines and the arming screen's checked alone against the game's (check.js), from
// the moments of flight, with the random seed ($F167) and the war's state made: strengths, sides,
// the objects in cells for the routines of the war's turn that take them so.
const { check, prefetch } = require('./check.js');
prefetch(['show_hud']);
const any = (rnd, list) => list[rnd(list.length)];
const seed = (c, rnd) => { c.M[0xF167] = rnd(256); c.M[0xF168] = rnd(256); };
const w = (M, a) => M[a] | M[a + 1] << 8;
// the objects as the war's turn holds them between move_forces and build_installations
const cells = c => {
  for (let ix = 0x6500; ix < 0x6680; ix += 6) {
    if (c.M[ix] === 0xFF) continue;
    c.M[ix + 1] = (w(c.M, ix + 1) >> 4) & 255; c.M[ix + 3] = (w(c.M, ix + 3) >> 4) & 255;
  }
};
// a war shuffled: strengths, sides, some slots empty, the base mark, the strengths' totals
const shuffle = (c, rnd) => {
  for (let ix = 0x6500; ix < 0x6680; ix += 6) {
    if (c.M[ix] === 0xFF) { if (!rnd(4)) c.M[ix] = rnd(5) | (rnd(2) << 7); continue; }
    if (!rnd(8)) { c.M[ix] = 0xFF; continue; }
    if (!rnd(4)) c.M[ix] ^= 0x80;
    c.M[ix + 5] = rnd(4) ? rnd(256) : any(rnd, [0, 1, 0x80, 0xFF]);
  }
  if (!rnd(4)) c.M[0x6500 + 6 * rnd(16)] |= 0x20;
  for (let k = 0; k < 10; k++) c.M[0xFF64 + k] = rnd(256);
  c.M[0xFF51] = rnd(8); c.M[0xFF72] = rnd(256); c.M[0xFF73] = rnd(3) ? 0 : rnd(4);
  for (let k = 0; k < 0x1E; k++) c.M[0x6680 + k] = rnd(3) ? rnd(8) : 0xFE + rnd(2);
};
let fails = 0;
for (const o of [
  { name: 'count_forces', from: 'show_hud', cases: 100, setup: (c, rnd) => shuffle(c, rnd) },
  { name: 'war_over', from: 'show_hud', cases: 100, outs: ['a'], setup: (c, rnd) => {
    for (let k = 0; k < 10; k++) c.M[0xFF64 + k] = rnd(2) * rnd(256); } },
  { name: 'side_total', from: 'show_hud', cases: 100, outs: ['a'], setup: (c, rnd) => {
    for (let k = 0; k < 10; k++) c.M[0xFF64 + k] = rnd(256); c.regs.h = 0xFF; c.regs.l = 0x64 + rnd(2); } },
  { name: 'grow_strengths', from: 'show_hud', cases: 200, setup: (c, rnd) => { shuffle(c, rnd); seed(c, rnd); } },
  { name: 'move_forces', from: 'show_hud', cases: 200, setup: (c, rnd) => { shuffle(c, rnd); seed(c, rnd); } },
  { name: 'battles', from: 'show_hud', cases: 200, setup: (c, rnd) => { shuffle(c, rnd); seed(c, rnd); cells(c); } },
  { name: 'build_installations', from: 'show_hud', cases: 200, setup: (c, rnd) => {
    shuffle(c, rnd); seed(c, rnd); cells(c); c.M[0xFF74] = rnd(16); c.M[0xFF6C] = rnd(256); c.M[0xFF6D] = rnd(256); } },
  { name: 'war_turn', from: 'show_hud', cases: 200, setup: (c, rnd) => { shuffle(c, rnd); seed(c, rnd); c.M[0xFF74] = rnd(16); } },
  { name: 'make_islands', from: 'show_hud', cases: 30, setup: (c, rnd) => seed(c, rnd) },
  { name: 'make_small_map', from: 'show_hud', cases: 30 },
  { name: 'hand_half_to_enemy', from: 'show_hud', cases: 40, setup: (c, rnd) => {
    const k = rnd(5); c.regs.b = k < 3 ? 16 : 8; c.regs.ix = [0x6500, 0x6560, 0x65C0, 0x6620, 0x6650][k]; c.M[0xFF51] = rnd(8); } },
  { name: 'new_war', from: 'show_hud', cases: 30, setup: (c, rnd) => { seed(c, rnd); c.M[0xFF51] = rnd(8); } },
  { name: 'new_game', from: 'show_hud', cases: 50 },
  { name: 'new_mission', from: 'show_hud', cases: 50, setup: (c, rnd) => shuffle(c, rnd) },
  { name: 'free_weight', from: 'show_hud', cases: 100, setup: (c, rnd) => {
    for (const a of [0xFF36, 0xFF37, 0xFF38, 0xFF21]) c.M[a] = rnd(21); } },
  { name: 'arming_controls', from: 'show_hud', cases: 400, setup: (c, rnd) => {
    for (const a of [0xFF36, 0xFF37, 0xFF38, 0xFF21]) c.M[a] = any(rnd, [0, 1, 19, 20, rnd(21)]);
    c.M[0x8C8B] = rnd(4); const f = rnd(2) ? rnd(6001) : rnd(300); c.M[0x8C8C] = f & 255; c.M[0x8C8D] = f >> 8;
    c.keys = rnd(3) ? [any(rnd, ['6', '7', '8', '5', '0', 'Q'])] : []; c.M[0xFF56] = 0; } },
  { name: 'draw_store_bars', from: 'show_hud', cases: 100, setup: (c, rnd) => {
    for (const a of [0xFF36, 0xFF37, 0xFF38, 0xFF21]) c.M[a] = rnd(21); } },
  { name: 'draw_bar_frames', from: 'show_hud', cases: 10 },
]) fails += check(o).fails;
process.exitCode = fails ? 1 : 0;
