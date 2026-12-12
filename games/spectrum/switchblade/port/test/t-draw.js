'use strict';
// The room drawing group checked alone against the game's code (check.js).
const { check, prefetch } = require('./check.js');
const names = process.argv.slice(2).length ? process.argv.slice(2) : ['cell_screen', 'hide_cell', 'black_cell', 'show_cell', 'draw_cell', 'draw_rows',
  'draw_row_back', 'draw_row_front', 'tile_two', 'tile_any', 'tile_plain', 'unpack', 'unpack_masked', 'unpack_mirror', 'and_unpack',
  'copy_cell', 'copy_rows', 'pack_rows', 'copy_wide', 'copy_one', 'hide_unseen', 'draw_big', 'shift_big', 'screen_row_8828'];
prefetch(names, { play: 'mix' });
let fails = 0;
for (const n of names) fails += check({ name: n, play: 'mix', outs: [] }).fails;
process.exitCode = fails ? 1 : 0;
