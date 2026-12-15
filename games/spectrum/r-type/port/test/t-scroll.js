'use strict';
// The scroll's routines alone against the game's.
const { check, prefetch } = require('./check.js');
const A = { update_screen: 0x8842, scroll_pass: 0x8979, new_column: 0x899F, build_tile: 0x8A13, shift_map: 0x8CD8, tile_column: 0x8741,
  tile_column_mirrored: 0x8778, tile_column_flipped: 0x87B8, tile_column_rotated: 0x87F2, draw_start_screen: 0xFEEB, restart_point: 0x8696, start_screen: 0x8721 };
const O = { levels: [1, 2, 3, 4, 5, 6, 7, 8], seeds: [1], frames: 1200, per: 30 };
prefetch(Object.values(A), O);
let f = 0;
const t = o => { f += check(Object.assign({ cases: 200, addr: A[o.name] }, O, o)).fails ? 1 : 0; };
for (const n of ['update_screen', 'scroll_pass', 'new_column', 'build_tile', 'shift_map', 'draw_start_screen', 'restart_point', 'start_screen']) t({ name: n, call: P => P[n]() });
for (const n of ['tile_column', 'tile_column_mirrored', 'tile_column_flipped', 'tile_column_rotated']) t({ name: n, call: (P, r) => P[n](r.a) });
process.exitCode = f ? 1 : 0;
