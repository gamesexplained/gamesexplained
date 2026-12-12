'use strict';
// The view's routines checked alone against the game's (check.js).
const { check, prefetch } = require('./check.js');
const ig = [[0xC04E, 0xC04F]];
prefetch(['clear_view_buffer', 'copy_view', 'clear_screen', 'draw_line', 'draw_sprite', 'landscape_grid', 'draw_landscape']);
let fails = 0;
for (const o of [
  { name: 'clear_view_buffer', ignore: ig },
  { name: 'copy_view', ignore: ig },
  { name: 'draw_line', cases: 600 },
  { name: 'draw_sprite', cases: 600 },
  { name: 'landscape_grid', cases: 400 },
  { name: 'draw_landscape', cases: 400 },
]) fails += check(o).fails;
process.exitCode = fails ? 1 : 0;
