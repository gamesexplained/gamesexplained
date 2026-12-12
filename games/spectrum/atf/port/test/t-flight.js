'use strict';
// The flight's and the terrain's routines checked alone against the game's (check.js).
const { check, prefetch } = require('./check.js');
const names = ['read_controls', 'fly', 'ground_height', 'draw_shadow', 'draw_atf', 'terrain_under_atf', 'fill_landscape',
  'add_landscape_rows', 'change_terrain', 'scroll_horizon_left', 'scroll_horizon_right', 'draw_horizon', 'find_base_under_atf', 'clear_base_mark'];
prefetch(names);
let fails = 0;
for (const o of [
  { name: 'read_controls', outs: ['a'] },
  { name: 'fly', cases: 600 },
  { name: 'ground_height', cases: 400, setup: (c, rnd) => { c.M[0xFF0A] = rnd(8); c.M[0xFF0B] = rnd(16); for (let k = 0; k < 256; k++) if (!rnd(3)) c.M[0x5B00 + k] ^= 0x80; } },
  { name: 'draw_shadow' },
  { name: 'draw_atf', cases: 400, setup: (c, rnd) => { if (rnd(3) === 0) c.M[0xFF5D] = rnd(0x18); } },
  { name: 'terrain_under_atf', outs: ['a'], cases: 600, setup: (c, rnd) => { const x = rnd(2048), y = rnd(1024); c.M[0xFF0E] = x & 255; c.M[0xFF0F] = x >> 8; c.M[0xFF10] = y & 255; c.M[0xFF11] = y >> 8; } },
  { name: 'fill_landscape', from: 'fly', cases: 300, setup: (c, rnd) => { c.M[0xFF1C] = rnd(4); c.M[0xFF4F] = rnd(3) ? 0 : rnd(10); } },
  { name: 'add_landscape_rows', from: 'fly', cases: 300, setup: (c, rnd) => { c.M[0xFF1C] = rnd(4); c.M[0xFF4F] = rnd(3) ? 0 : rnd(10); c.regs.c = rnd(40); } },
  { name: 'change_terrain', cases: 600, setup: (c, rnd) => { if (rnd(2)) c.M[0xFF1F] = rnd(4); } },
  { name: 'scroll_horizon_left' }, { name: 'scroll_horizon_right' }, { name: 'draw_horizon' },
  { name: 'find_base_under_atf', from: 'fly' }, { name: 'clear_base_mark', from: 'fly' },
]) fails += check(o).fails;
process.exitCode = fails ? 1 : 0;
