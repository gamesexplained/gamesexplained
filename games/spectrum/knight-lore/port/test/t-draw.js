'use strict';
// The picture: positions, sprites, the overlap marks, the draw list, the depth sort and the whole
// picture drawn, each against the game's, on moments of play.
const { check } = require('./check.js');
let fails = 0;
const c = o => { fails += check(Object.assign({ from: 'build_draw_list', cases: 20 }, o)).fails; };
const anyIX = (k, r) => { k.regs.ix = 0x5C08 + 32 * r(40); };
const liveIX = (k, r) => { for (let n = 0; n < 50; n++) { k.regs.ix = 0x5C08 + 32 * r(40); if (k.M[k.regs.ix] > 1) return; } };
c({ name: 'record_address', setup: (k, r) => { k.regs.a = r(256); }, outs: ['hl'] });
c({ name: 'screen_position', setup: anyIX, outs: ['cf'] });
c({ name: 'measure_sprite', setup: liveIX });
c({ name: 'mark_overlapping', setup: liveIX, outs: ['iy'] });
c({ name: 'save_old_rect', setup: anyIX });
c({ name: 'draw_sprite', setup: (k, r) => { liveIX(k, r); k.M[k.regs.ix + 7] ^= r(4) << 6; P(k); }, cases: 60 });
c({ name: 'draw_object', setup: (k, r) => { liveIX(k, r); k.M[k.regs.ix + 7] ^= r(4) << 6; }, cases: 60 });
c({ name: 'build_draw_list' });
c({ name: 'depth_sort_draw', from: 'depth_sort_draw', cases: 40 });
c({ name: 'draw_picture', from: 'draw_picture', cases: 40 });
function P(k) { k.M[k.regs.ix + 0x1A] = k.M[k.regs.ix + 0x1A]; }
process.exitCode = fails ? 1 : 0;
