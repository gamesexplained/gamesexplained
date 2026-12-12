'use strict';
// The text and interrupt groups checked alone against the game's code (check.js).
const { check, prefetch } = require('./check.js');
const names = ['print_string', 'print_char', 'text_pos', 'attr_of', 'cls', 'attrs_fill', 'attrs_black', 'attrs_rows_1_22', 'print_panel_texts',
  'print_colour_string', 'print_string_tall', 'read_controls', 'read_direction', 'frame_timers'];
prefetch(names, { play: 'mix' });
let fails = 0;
for (const n of names) fails += check({ name: n, play: 'mix', outs: n === 'read_controls' ? ['a', 'zf'] : n === 'read_direction' ? ['cf', 'd', 'e'] : [] }).fails;
process.exitCode = fails ? 1 : 0;
