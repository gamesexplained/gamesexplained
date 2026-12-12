'use strict';
// The sprite group checked alone against the game's code (check.js).
const { check, prefetch } = require('./check.js');
const names = process.argv.slice(2).length ? process.argv.slice(2) : ['draw_objects', 'draw_objects_de', 'draw_objects_bc', 'draw_object',
  'clip_and_draw', 'clip_rows', 'clip_bottom', 'draw_at_732a', 'alive_bits', 'alive_bits_a', 'mul8', 'overlaps_window'];
prefetch(names, { play: 'mix' });
let fails = 0;
for (const n of names) fails += check({ name: n, play: 'mix', outs: n === 'overlaps_window' ? ['cf'] : n === 'mul8' ? ['hl'] : n.startsWith('alive') ? ['zf'] : [] }).fails;
process.exitCode = fails ? 1 : 0;
