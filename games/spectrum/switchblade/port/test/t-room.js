'use strict';
// The room group checked alone against the game's code (check.js): the routines on the moments the
// sessions call them, and the builder and entering a room on every room of the map, set up from
// those moments.
const { check, prefetch } = require('./check.js');
const E = {
  room_edge: 0x955A, enter_room: 0x95C3, room_number: 0x95F9, build_room: 0x9F34, room_objects: 0xA41E,
  area_bits: 0xA4D1, area_visible: 0xA569, save_room_bits: 0xA58A, spawn_seen: 0xA59B, spawn_area: 0xA59E,
  spawn_creature: 0xA5BF, random: 0xA632, clear_cells: 0x70EF, ladder_at: 0xA20D, ladder_row: 0xA265,
  cell_listed: 0xA334, lay_pattern: 0xA02E, walls_entry: 0xA0EE, rubble_pick: 0xA0AD,
};
const OUTS = { room_number: ['a'], area_visible: ['zf', 'd'], random: ['a'], spawn_creature: ['cf'], cell_listed: ['cf', 'c'] };
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(E);
prefetch(names.filter(n => E[n]).map(n => E[n]), { play: 'mix' });
let fails = 0;
for (const n of names) {
  if (E[n]) fails += check({ name: n, entry: E[n], play: 'mix', outs: OUTS[n] || [] }).fails;
}
// every room built, with a room above it or none, and every place on the map entered (row $69DF,
// column $69E0: the rows' columns from the table at $7048)
if (!process.argv.slice(2).length || names.includes('every_room')) {
  const M0 = require('./lib.js').memory().ram;
  const places = [];
  for (let row = 0; row < 0x14; row++) {
    for (let i = 0; i < M0[0x70C7 + row]; i++) places.push([row, M0[0x7048 + M0[0x70DB + row] + i]]);
  }
  let k = 0;
  fails += check({ name: 'build_room (every room)', entry: 0x9F34, play: 'mix', cases: 0x7F, setup: (c, rnd) => {
    k++;
    c.M[0x6BDD] = k;
    c.M[0x6BDC] = k % 3 ? rnd(0x7F) + 1 : 0;
  } }).fails;
  k = 0;
  fails += check({ name: 'enter_room (every place)', entry: 0x95C3, play: 'mix', cases: places.length, setup: c => {
    const [row, col] = places[k++];
    c.M[0x69DF] = row; c.M[0x69E0] = col;
    c.regs.iy = 0x5D00;
  } }).fails;
}
process.exitCode = fails ? 1 : 0;
