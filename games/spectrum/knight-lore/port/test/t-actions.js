'use strict';
// Sabreman's actions: appearing and vanishing, picking up and dropping, the charms and the
// cauldron, the change between man and wolf, the heads, the wanderers and the controls in every
// way of playing, against the game's: on the moments the game calls each, in every room, and on
// moments changed to reach what play seldom does.
const { check, prefetch } = require('./check.js');
let fails = 0;
const TOUR = { states: 't', most: 400, per: 2, passes: 20 };
const c = o => { fails += check(Object.assign({ cases: 40 }, o)).fails; };
const t = o => c(Object.assign({}, TOUR, o));
const liveIX = (k, r) => { for (let n = 0; n < 50; n++) { k.regs.ix = 0x5C08 + 32 * r(40); if (k.M[k.regs.ix] > 1) return; } };
const man = k => { k.regs.ix = 0x5C08; };
const own = ['appear_step', 'appear_done', 'start_vanish', 'vanish_step', 'vanish_from_world', 'vanish_last', 'extra_life',
  'charm_in_cauldron', 'charm', 'transforming', 'head_man', 'head_wolf', 'wander_head', 'cauldron', 'cauldron_froth',
  'read_controls', 'pick_up_drop', 'start_transform'];
prefetch(['build_draw_list', ...own], TOUR);
for (const name of own) t({ name });
// the controls, every way of playing, with keys and a joystick held at random
const KEYS = [0, 1, 2, 3, 4, 8, 9, 10, 11, 12, 16, 17, 18, 19, 20, 24, 25, 26, 27, 28, 32, 33, 34, 35, 36];
const controls = (k, r) => {
  k.M[0x5BA4] = r(16); k.M[0x5BC3] = r(8) ? 0 : 1; k.M[0x5BC4] = r(8) ? 0 : 1;
  k.keys = []; for (let n = r(4); n; n--) k.keys.push(KEYS[r(KEYS.length)] + 8 * r(5) & 63);
  k.joy = r(32);
};
c({ name: 'read_controls', from: 'build_draw_list', setup: controls, cases: 300 });
for (const name of ['read_keyboard', 'read_kempston', 'read_cursor']) c({ name, from: 'build_draw_list', setup: controls, outs: ['c'], cases: 100 });
c({ name: 'read_any_key', from: 'build_draw_list', setup: (k, r) => { controls(k, r); k.regs.c = r(32); }, outs: ['c'], cases: 100 });
c({ name: 'pick_pressed', from: 'build_draw_list', setup: (k, r) => { k.M[0x5BA4] = r(16); k.M[0x5BB5] = r(64); }, outs: ['a', 'zf'], cases: 100 });
// picking up and dropping: Sabreman with the control held, things in the pocket, a charm near him
const pocket = (k, r) => {
  man(k); k.M[0x5BB3] = r(4) ? 0 : 1; k.M[0x5BB5] = r(2) ? 0x10 : 0; k.M[0x5BA4] &= 0xF7;
  k.M[0x5C14] = (k.M[0x5C14] & 0xF3) | (r(4) ? 4 : 0);
  for (let e = 0x5BDC; e < 0x5BE8; e += 4) if (r(2)) { k.M[e] = 0x60 + r(7); k.M[e + 1] = r(256); k.M[e + 2] = 0x00; k.M[e + 3] = 0x70 + r(2); }
  if (r(2)) { const iy = 0x5C48 + 0x20 * r(2); k.M[iy] = 0x60 + r(8); for (let b = 1; b <= 3; b++) k.M[iy + b] = k.M[0x5C08 + b] + r(9) - 4; k.M[iy + 4] = k.M[iy + 5] = 5; k.M[iy + 6] = 0x0C; }
  if (r(3) === 0) k.M[0x5C10] = 0x88;
  k.regs.c = r(32);
};
c({ name: 'pick_up_drop', from: 'build_draw_list', setup: pocket, outs: ['c'], cases: 300 });
c({ name: 'charm_in_reach', from: 'build_draw_list', setup: (k, r) => { pocket(k, r); k.regs.iy = 0x5C48 + 0x20 * r(2); }, outs: ['cf'], cases: 100 });
c({ name: 'within_reach', from: 'build_draw_list', setup: (k, r) => { pocket(k, r); k.regs.iy = 0x5C48 + 0x20 * r(2); }, outs: ['cf'], cases: 100 });
c({ name: 'is_moving', from: 'build_draw_list', setup: liveIX, outs: ['zf'] });
// the charms: one at the cauldron, judged right or wrong, the fourteenth winning the quest
const cauldron = (k, r) => {
  liveIX(k, r); const ix = k.regs.ix;
  k.M[ix] = 0x60 + r(8); k.M[ix + 1] = 0x80 + (r(3) ? 0 : r(5) - 2); k.M[ix + 2] = 0x80 + (r(3) ? 0 : r(5) - 2); k.M[ix + 3] = 0x78 + r(0x30);
  k.M[0x5BBB] = r(2) ? 0x0D : r(14);
  if (r(2)) k.M[ix] = 0x60 | k.M[0xC27D + k.M[0x5BBB]];
};
c({ name: 'charm_in_cauldron', from: 'build_draw_list', setup: cauldron, cases: 40 });
c({ name: 'charm_judged', from: 'build_draw_list', setup: cauldron, cases: 20 });
c({ name: 'flash_screen', from: 'build_draw_list', setup: liveIX, cases: 4, timed: true });
c({ name: 'quest_complete', from: 'build_draw_list' });
c({ name: 'charm', from: 'build_draw_list', setup: liveIX });
c({ name: 'extra_life', from: 'build_draw_list', setup: (k, r) => { liveIX(k, r); if (r(2)) for (let b = 1; b <= 3; b++) k.M[k.regs.ix + b] = k.M[0x5C08 + b]; } });
// the change between man and wolf
const due = (k, r) => { man(k); k.M[0x5BB1] = r(2) ? 0 : 1; k.M[0x5C14] &= r(2) ? 0x07 : 0xFF; };
c({ name: 'start_transform', from: 'build_draw_list', setup: due });
c({ name: 'transforming', from: 'build_draw_list', setup: (k, r) => { man(k); k.M[0x5C08] = 0x5C + r(4); k.M[0x5C18] = 1 + r(8); k.M[0x5BB1] = r(2) ? 0x18 : 0x38; k.M[0x5BA2] = r(256); k.M[0x5C15] ^= r(2) << 6; } });
c({ name: 'head_follow', from: 'build_draw_list', setup: (k, r) => { k.regs.ix = 0x5C28; k.M[0x5BA5] = [0, 1, 0xFE, 0xFF, r(256)][r(5)]; k.M[0x5C35] = r(3) ? 0 : r(256); } });
c({ name: 'wander_head', from: 'build_draw_list', setup: (k, r) => { liveIX(k, r); k.M[k.regs.ix + 0x0C] = r(4); k.M[k.regs.ix + 0x0D] = r(256); } });
for (const name of ['appear_step', 'appear_done', 'start_vanish', 'vanish_step', 'vanish_from_world', 'vanish_last'])
  c({ name, from: 'build_draw_list', setup: liveIX, cases: 20 });
process.exitCode = fails ? 1 : 0;
