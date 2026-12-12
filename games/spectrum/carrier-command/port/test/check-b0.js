'use strict';
// Bank 0's routines checked alone against the game's own (check.js), on the moments the game
// calls each (bank 0 is paged in for the 3D view), some with their inputs shaken up.
//   node check-b0.js [cases]   (ONLY=name,... for some)
const { check } = require('./check.js');
const N = +(process.argv[2] || 200);
let bad = 0;
const run = o => { if (check(Object.assign({ cases: N, per: 8 }, o)).fails) bad++; };
const setHL = (S, k, v) => { S.regs[k] = v & 0xFFFF; S.regs[k[0]] = (v >> 8) & 255; S.regs[k[1]] = v & 255; };
const rnd16 = rnd => [rnd(65536), rnd(256), (rnd(2) ? 1 : -1) * rnd(0x1000) & 0xFFFF, 0x8000, 0x7FFF, 0, 1][rnd(7)];
const outs = ['a', 'hl', 'de', 'cf'];
// the view's own routines: cases where the game calls each, gathered together first
const own = { bank: 0, per: 3, most: 25 };
const OWN = ['view_angles', 'view_turn', 'view_turn_obj', 'view_turn16_obj', 'project', 'project_ix', 'clip', 'fill', 'draw_poly', 'fill_span', 'clipped_line', 'sea',
  'objects', 'sight_pick', 'figures_turn', 'figures', 'view_click', 'save_page', 'radar_draw', 'radar_clear_off_page'];
// the drawers and what they build with
const DRAW = ['vertices', 'facing', 'cut_near', 'translate', 'scale_basis', 'faces', 'faces_near', 'lines', 'shape', 'box_turned',
  'box_upright', 'carrier_frame', 'island_frame', 'radar_island', 'view_static', 'island_draw', 'gun_sort', 'centre_sort',
  'building_sort', 'carrier_sort', 'draw_one', 'draw_sorted'];
OWN.push(...DRAW);
{
  const { gatherMany } = require('./check.js');
  const probe = require('./port.js').loadPort().makePort(new Uint8Array(65536), {});
  const addr = n => parseInt(Object.keys(probe.CODE).find(k => probe.CODE[k] === n).split(':').pop(), 16);
  const want = OWN.filter(n => !process.env.ONLY || process.env.ONLY.split(',').includes(n));
  gatherMany(want.map(n => [addr(n), 0]), own);
}
// the arithmetic, called from bank 6 through the far call: its inputs made up
const far = { from: 0xC3F6, fromBank: 3, bank: 0, per: 6 };
run(Object.assign({}, far, { name: 'atan', outs: ['a'], setup: (S, rnd) => { setHL(S, 'hl', rnd16(rnd)); setHL(S, 'de', rnd16(rnd)); } }));
run(Object.assign({}, far, { name: 'divide', outs: ['hl', 'cf'], setup: (S, rnd) => { setHL(S, 'hl', rnd16(rnd)); setHL(S, 'de', rnd16(rnd) || 1); } }));
run(Object.assign({}, far, { name: 'div_log', outs: ['hl', 'cf'], setup: (S, rnd) => { setHL(S, 'hl', rnd16(rnd)); setHL(S, 'de', rnd(65536)); } }));
run(Object.assign({}, far, { name: 'mul_sq', outs: ['hl', 'cf'], setup: (S, rnd) => { S.regs.a = rnd(256); S.regs.e = rnd(256); } }));
run(Object.assign({}, far, { name: 'mul_round', outs: ['hl'], setup: (S, rnd) => { S.regs.a = rnd(256); S.regs.e = rnd(256); } }));
run(Object.assign({}, far, { name: 'mul16', outs: ['hl'], setup: (S, rnd) => { setHL(S, 'hl', rnd16(rnd)); setHL(S, 'de', rnd16(rnd)); } }));
run(Object.assign({}, far, { name: 'fit8', outs: ['hl', 'de'], setup: (S, rnd) => { setHL(S, 'hl', rnd16(rnd)); setHL(S, 'de', rnd16(rnd)); S.regs.c = 0; } }));
for (const n of ['turn_79c5', 'turn_b930', 'turn_b932', 'turn_79cd'])
  run(Object.assign({}, far, { name: n, outs: ['hl', 'de'], setup: (S, rnd) => { S.regs.a = rnd(256); S.regs.e = rnd(256); } }));
run(Object.assign({}, far, { name: 'mul_a16', outs: ['hl', 'de'], setup: (S, rnd) => { setHL(S, 'hl', rnd16(rnd)); S.regs.a = rnd(256); } }));
// the view's own: on the game's calls
run(Object.assign({ name: 'view_angles' }, own));
run(Object.assign({ name: 'view_turn', outs: ['hl', 'bc', 'de'] }, own));
run(Object.assign({ name: 'view_turn_obj', outs: ['hl', 'bc', 'de'] }, own));
run(Object.assign({ name: 'view_turn16_obj', outs: ['hl', 'bc', 'de'] }, own));
run({ name: 'sincos16', bank: 0, outs: ['hl', 'de'], setup: (S, rnd) => setHL(S, 'hl', rnd(65536)) , from: 0xC3F6, fromBank: 3 });
run(Object.assign({ name: 'project' }, own));
run(Object.assign({ name: 'project_ix' }, own));
run(Object.assign({ name: 'clip', outs: ['a'] }, own));
run(Object.assign({ name: 'fill' }, own));
run(Object.assign({ name: 'draw_poly' }, own));
run(Object.assign({ name: 'fill_span' }, own));
run(Object.assign({ name: 'clipped_line', outs: [] }, own));
run(Object.assign({ name: 'sea' }, own));
for (const name of ['objects', 'figures_turn', 'figures', 'view_click', 'save_page', 'radar_draw', 'radar_clear_off_page'])
  run(Object.assign({ name }, own));
run(Object.assign({ name: 'sight_pick', outs: ['zf'] }, own));
for (const name of DRAW) {
  if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) continue;
  run(Object.assign({ name, outs: { facing: ['cf'], vertices: ['de'] }[name] || [] }, own));
}
// lines with ends anywhere, cut and drawn
const coord = (rnd, lim) => [rnd(lim + 1), (rnd(2) ? -1 : 1) * rnd(600) & 0xFFFF, lim + rnd(400), -rnd(400) & 0xFFFF, 0, lim][rnd(6)];
run(Object.assign({}, far, { name: 'clipped_line', outs: [], setup: (S, rnd) => {
  setHL(S, 'bc', coord(rnd, 0xBF)); setHL(S, 'de', coord(rnd, 0xBF));
  S.regs.bc_ = coord(rnd, 0x5F); S.regs.de_ = coord(rnd, 0x5F);
} }));
process.exit(bad ? 1 : 0);
