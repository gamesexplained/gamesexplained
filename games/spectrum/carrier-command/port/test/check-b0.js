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
process.exit(bad ? 1 : 0);
