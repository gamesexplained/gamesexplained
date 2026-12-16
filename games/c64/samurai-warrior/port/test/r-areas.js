'use strict';
// The areas, the scroll and the background (src/g-areas.js). The moments in work/states cover every
// area; setup picks an area for area_start and puts the drawing routines on tiles, objects and
// spawns the areas use.
require('../src/names.js');
const N = globalThis.SWNames;
module.exports = add => {
  const all = ['a', 'x', 'y', 'c'];
  // figures
  add('fig_spawn', { outs: all, setup: (M, c, rnd) => {
    for (let x = 0; x < 4; x++) if (rnd(3)) M[0x62 + x] &= ~0x40; else M[0x62 + x] |= 0x40;
    return { a: rnd(44), x: rnd(48) };
  } });
  add('figures_reset', { outs: all });
  add('figures_spawn', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => {
    // at a spawn's column, now and then
    if (rnd(2)) {
      const p = (M[0x95] | M[0x96] << 8) + M[0x9F];
      M[0xA9] = M[p]; M[0xA8] = (M[p + 1] + rnd(3)) & 255;
      for (let x = 1; x < 4; x++) if (rnd(2)) M[0x62 + x] &= ~0x40;
    }
  } });
  // the scenery's columns
  add('multiply', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => (rnd(2) ? { a: rnd(16), x: rnd(16) } : {}) });
  add('ground_adjust', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => ({ a: rnd(15), x: rnd(5) }) });
  add('colour_table_set', { outs: ['a', 'y'], setup: (M, c, rnd) => ({ a: rnd(3) }) });
  add('tile_column', { outs: all, setup: (M, c, rnd) => ({ a: rnd(4) ? rnd(0x60) : 0x80 + rnd(0x50), x: rnd(8), y: 2 + rnd(19) }) });
  add('object_draw', { outs: all, setup: (M, c, rnd) => ({ a: 0x80 + rnd(0x22), x: rnd(24), y: rnd(25) }) });
  add('layers_draw', { outs: all, setup: (M, c, rnd) => { M[0xA0] = rnd(5); } });
  add('objects_draw', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => {
    // inside an object of the list, now and then
    if (rnd(2)) {
      const p = (M[0x93] | M[0x94] << 8) + 4 * rnd(3);
      M[0xA9] = M[p]; M[0xA8] = (M[p + 1] + rnd(6)) & 255;
    }
  } });
  add('column_write', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => { if (rnd(2)) M[N.column_now] = rnd(40); } });
  add('ground_shift', { outs: ['a', 'x', 'y'] });
  add('column_build', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => {
    M[0xA0] = rnd(5);
    if (rnd(2)) {
      const p = (M[0x95] | M[0x96] << 8) + M[0x9F];
      M[0xA9] = M[p]; M[0xA8] = M[p + 1];
    }
  } });
  add('area_start', { cases: 400, outs: ['a', 'c'], setup: (M, c, rnd) => ({ a: rnd(18) }) });
  // the area's end
  const ends = (M, rnd) => {
    if (rnd(2)) { M[0xA9] = (M[0xAB] - 1 + rnd(3)) & 255; M[0xA8] = (M[0xAA] - 1 + rnd(3)) & 255; }
  };
  add('area_end_test', { outs: ['a', 'c'], setup: (M, c, rnd) => { ends(M, rnd); } });
  add('area_exit_test', { outs: ['a', 'c'], setup: (M, c, rnd) => {
    ends(M, rnd);
    if (rnd(3)) M[0xAE] = 0;
    M[0x20] = rnd(3) ? rnd(2) : rnd(256); M[0x1C] = rnd(256);
    if (rnd(2)) for (let x = 0; x < 3; x++) M[0x62 + x] &= ~0x20;
  } });
  // the scroll
  add('scroll_start_test', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => {
    const x = rnd(4);
    if (rnd(4)) M[0x62 + x] |= 0x80;
    M[0xBC] = rnd(4) ? 0 : rnd(256);
    ends(M, rnd);
    M[0xB4] = rnd(3);
    M[0x26C4 + x] = rnd(3) ? 1 + rnd(4) : rnd(256);
    const d = rnd(4) ? 0x80 + rnd(0x40) : rnd(512) - 128, X = (M[0xA4] | M[0xA5] << 8) + d;
    M[0x56 + x] = X & 255; M[0x5A + x] = (X >> 8) & 255;
    return { x };
  } });
  add('scroll_step', { irq: true, outs: ['a', 'x', 'c'], setup: (M, c, rnd) => {
    ends(M, rnd);
    M[0xB4] = rnd(3); M[0xBB] = rnd(8); M[0xB6] = rnd(2);
    for (let x = 0; x < 4; x++) {
      if (rnd(2)) M[0x28 + x] = rnd(4);
      if (rnd(3)) { M[0x1C + x] = rnd(3) ? rnd(256) : rnd(3); M[0x20 + x] = rnd(2); }
    }
  } });
  add('scroll_flip', { irq: true, outs: ['a', 'y'], setup: (M, c, rnd) => {
    M[0xB5] = rnd(4) ? 1 : 0; M[0xB6] = rnd(4) ? 1 : 0; M[0xB4] = rnd(3);
    M[0xE9] = rnd(3) ? 0 : rnd(6); M[0xA0] = rnd(5);
  } });
  add('colours_scroll', { irq: true, outs: ['a', 'x', 'y'], setup: (M, c, rnd) => {
    M[0xE9] = rnd(2) ? 0 : rnd(6); M[0xB0] = rnd(3) ? 0 : rnd(6); M[0xA0] = rnd(5);
    M[0xB1] = rnd(3) ? 0x14 : 0x12 + rnd(6);
  } });
  add('screen_copy_left', { outs: ['a', 'y'], setup: (M, c, rnd) => ({ y: 1 + rnd(40) }) });
  add('screen_copy_right', { outs: ['a', 'y'], setup: (M, c, rnd) => ({ y: 1 + rnd(40) }) });
  add('screen_prepare', { irq: true, outs: ['a', 'y'], setup: (M, c, rnd) => {
    M[0xB7] = 1 + rnd(41); M[0xB8] = rnd(8) ? M[N.copy_speeds + rnd(3)] : rnd(256); M[0xBA] ^= rnd(2) << 4;
  } });
  add('scroll_reset', { outs: ['a', 'y'] });
  // the characters and the tile sets
  add('chars_animate', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => { M[0xEE] = rnd(2) ? 1 : 1 + rnd(12); } });
  add('chars_swap', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => ({ a: rnd(256), x: rnd(256) }) });
  add('anim_set', { outs: ['a', 'y'], setup: (M, c, rnd) => ({ a: rnd(2) }) });
  add('tileset_load', { cases: 100, outs: ['a', 'x', 'y'], setup: (M, c, rnd) => ({ a: rnd(2) }) });
  const SWAPS = [[6, 0x30, 0xD0], [1, 0x1C, 0xD6], [9, 0xF0, 0xD7]];
  add('pages_swap', { cases: 100, outs: ['a', 'x', 'y'], setup: (M, c, rnd) => {
    const [a, x, y] = rnd(2) ? SWAPS[rnd(3)] : [1 + rnd(8), 0x84 + rnd(0x40), 0xD0 + rnd(8)];
    return { a, x, y };
  } });
};
