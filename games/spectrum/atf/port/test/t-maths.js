'use strict';
// The arithmetic checked alone against the game's (check.js), on the moments the game calls each,
// and on random arguments.
const { check, prefetch } = require('./check.js');
prefetch(['world_to_square', 'divide_signed', 'random_byte', 'scale_by_speed', 'heading_to_degrees', 'draw_ground_objects', 'random_step']);
let fails = 0;
const rnd16 = rnd => (rnd(65536));
for (const o of [
  { name: 'world_to_square', outs: ['a', 'h'] },
  { name: 'divide_signed', outs: ['a'], cases: 2000, setup: (c, rnd) => { if (rnd(2)) { const h = rnd16(rnd), d = rnd(8) ? rnd16(rnd) : rnd(4); c.regs.h = h >> 8; c.regs.l = h & 255; c.regs.d = d >> 8; c.regs.e = d & 255; } } },
  { name: 'random_byte', outs: ['a'] },
  { name: 'random_step', outs: ['a'] },
  { name: 'scale_by_speed', outs: ['a'] },
  { name: 'heading_to_degrees', outs: ['hl'], cases: 600, setup: (c, rnd) => { const h = rnd(2) ? rnd(511) : (-rnd(511)) & 0xFFFF; c.regs.h = h >> 8; c.regs.l = h & 255; } },
  { name: 'draw_ground_objects', cases: 600 },
]) fails += check(o).fails;
process.exitCode = fails ? 1 : 0;
