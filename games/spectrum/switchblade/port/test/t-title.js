'use strict';
// The title group and the panel checked alone against the game's code (check.js): the routines on
// the moments the sessions call them; the panel's with its values changed, and a new game started
// from each of the cheat's places.
const { check, prefetch, entries } = require('./check.js');
const E = {
  panel_weapon: [0xFF01, 0], panel_fragments: [0xFF3C, 0], panel_meters: [0xFF64, 0], meter_bar: [0xFF7C, 0],
  panel_attrs: [0xFFEB, 0], set_weapon: [0x98F3], read_controls: [0x8529], letter_at: [0xA91B], attrs_white: [0x65EE],
};
const OUTS = { panel_attrs: ['zf'], read_controls: ['zf', 'a'], letter_at: ['a'] };
const args = process.argv.slice(2);
const names = args.length ? args : Object.keys(E).concat(['panel_changes', 'start_game']);
prefetch(names.filter(n => E[n]).map(n => E[n][0]), { play: 'mix' });
let fails = 0;
for (const n of names) {
  if (E[n]) fails += check({ name: n, entry: E[n][0], bank: E[n][1], play: 'mix', outs: OUTS[n] || [] }).fails;
}
if (names.includes('panel_changes')) {
  // the panel with its values moved: weapon power, fragments, combat meter and energy
  for (const [n, a] of [['panel_weapon', 0xFF01], ['panel_meters', 0xFF64]]) {
    fails += check({ name: n + ' (values changed)', entry: a, bank: 0, play: 'mix', cases: 200, setup: (c, rnd) => {
      c.M[0x6649] = rnd(0x11); c.M[0x664E] = rnd(8); c.M[0x6645] = rnd(0x21); c.M[0x6642] = rnd(0x21);
      if (rnd(2)) c.M[0x664A] = c.M[0x6649];
    } }).fails;
  }
}
if (names.includes('start_game')) {
  // a game started from the usual place and from each of the cheat's
  const at = [0x0300, 0x0D06, 0x1209, 0x0E0F, 0x140F];
  let k = 0;
  const cases0 = entries(0xFF64, 0, { play: 'mix' });
  fails += check({ name: 'start_game (each place)', entry: 0x5C96, play: 'mix', cases0, cases: at.length * 3, setup: c => {
    const bc = at[k++ % at.length]; c.regs.b = bc >> 8; c.regs.c = bc & 255;
  } }).fails;
}
process.exitCode = fails ? 1 : 0;
