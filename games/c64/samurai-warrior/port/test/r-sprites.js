'use strict';
// The sprites' routines (src/g-sprites.js): play's interrupts and the sprite shapes.
// An interrupt's handler ends in an RTI, which cpu.call cannot return through: the game's side
// stops there (RTI, below). A handler of pair 0 or pair 2 goes on at $4084 or $40A8, the test of
// the other timer, and stops there when it is checked alone. The JMPs whose operands the handlers
// rewrite are given one of the addresses the game writes there.
const fs = require('fs'), path = require('path');
const lib = require('./lib.js');

// every RTI of play's handlers ($4076-$45A8)
const L = JSON.parse(fs.readFileSync(path.join(lib.GAME, 'listing.json'), 'utf8'));
const RTI = {};
for (const r of L.records) if (r.m === 'rti' && r.a >= 0x4076 && r.a < 0x45A9) RTI[r.a] = () => true;
const stopAt = (...a) => Object.assign({}, RTI, ...a.map(x => ({ [x]: () => true })));

// what the game writes into each JMP's operand
const OPS = {
  0x4082: [0x4084, 0x40B4, 0x40CD, 0x40E5],
  0x4089: [0x408B, 0x4103, 0x4116, 0x412D],
  0x40A6: [0x40A8, 0x4145, 0x4159, 0x4171],
  0x40AD: [0x40AF, 0x418A, 0x419D, 0x41B4],
  0x4098: [0x408B, 0x41D1, 0x43F1, 0x44BB, 0x4499, 0x453F, 0x4582, 0x447B],
};
const pick = (rnd, l) => l[rnd(l.length)];
// the operands set (sometimes), the CIAs' flags and the video chip's latch at random, and the raster
// on a line whose low byte is $13 ($113 in play), which timers_start_irq waits for
function chips(M, c, rnd) {
  for (const [a, l] of Object.entries(OPS)) if (rnd(4)) { const v = pick(rnd, l); M[+a] = v & 255; M[+a + 1] = v >> 8; }
  if (c.cia) for (const k of [0, 1]) { c.cia[k].icr = rnd(4); c.cia[k].mask = rnd(8) ? 3 : rnd(4); }
  c.latch = rnd(2); c.enable = 1;
  c.raster = 0x13;
  // the band counts near their end, so that the timers stop now and then
  for (let k = 0; k < 4; k++) if (rnd(2)) M[0x18 + k] = 1 + rnd(3);
}
const irq = (o = {}) => Object.assign({ irq: true, outs: [], hooks: RTI, setup: chips }, o);

// the frames' pieces at random: the frame, the set ($3A), a third column ($39), and the caches
// told now and then that a block holds the piece it is about to get
const caches = (M, rnd) => {
  for (let k = 0; k < 30; k++) {
    if (!rnd(3)) M[0x489A + k] = rnd(2) ? 0xFF : rnd(256);
    if (!rnd(3)) M[0x48B8 + k] = pick(rnd, [0, 1, 0xFF]);
  }
};
const pieces = (M, rnd) => {
  M[0x3A] = rnd(2);
  M[0x39] = rnd(3) ? 0 : 1;
  M[0x35] = M[0x3A] ? rnd(0x51) : rnd(0xCF);
  caches(M, rnd);
};
// a piece's pointer tables as frame_build sets them
const tables = (M, rnd) => {
  const b = rnd(2);
  M[0x3B] = 0; M[0x3D] = 0; M[0x3C] = 0x18 + b; M[0x3E] = 0x1A + b;
};
// a sprite block's address: a buffer's, from the tables at $4836
const blockAt = (M, rnd, lo, hi) => {
  const n = rnd(5), x = rnd(10);
  M[lo] = M[0x4836 + 20 * n + x]; M[hi] = M[0x4840 + 20 * n + x];
};

module.exports = add => {
  // the interrupts
  add('irq_play', irq({ cases: 600 }));
  add('nmi_play', irq({ cases: 600 }));
  add('rti_reset', irq({ cases: 20 }));
  add('timer_a_jump', irq({ entry: 0x4080 }));       // from the PHA before it, which keeps A for $4084
  add('timer_b_jump', irq());
  add('raster_jump', irq());
  add('nmi_pair2_go', irq());
  add('timer2a_jump', irq({ entry: 0x40A4 }));       // the same, from nmi_pair2_go's PHA
  add('timer2b_jump', irq());
  for (const n of ['pair0_band_half', 'pair0_band_end', 'pair0_top']) add(n, irq({ hooks: stopAt(0x4084) }));
  for (const n of ['pair1_band_half', 'pair1_band_end', 'pair1_top']) add(n, irq());
  for (const n of ['pair2_band_half', 'pair2_band_end', 'pair2_top']) add(n, irq({ hooks: stopAt(0x40A8) }));
  for (const n of ['pair3_band_half', 'pair3_band_end', 'pair3_top']) add(n, irq());
  for (const n of ['frame_top_irq', 'timers_start_irq', 'panel_end_irq', 'playfield_irq', 'panel_irq',
    'shadows_copy_irq', 'sprites_hide_irq']) add(n, irq());
  // their installation
  add('play_irq_install', { cases: 100, outs: ['a', 'x', 'y'], setup: (M, c, rnd) => { caches(M, rnd); } });
  add('sprites_init', { cases: 100, outs: ['a', 'x', 'y'], setup: (M, c, rnd) => { caches(M, rnd); } });
  // the shapes
  add('fig_frame_build', { cases: 600, outs: ['a', 'x', 'y'], setup: (M, c, rnd) => {
    pieces(M, rnd);
    return { a: M[0x35], x: 2 * rnd(4), y: rnd(4) ? rnd(2) : rnd(256) };
  } });
  add('portrait_frame_build', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => {
    pieces(M, rnd);
    return { a: M[0x35], x: 8, y: rnd(2) };
  } });
  add('frame_build', { cases: 600, outs: ['a', 'x', 'y'], setup: (M, c, rnd) => {
    pieces(M, rnd);
    return { a: rnd(4) ? rnd(2) : rnd(256), x: rnd(9), y: rnd(2) };
  } });
  add('piece_place', { cases: 600, outs: ['a', 'x', 'y'], setup: (M, c, rnd) => {
    tables(M, rnd); caches(M, rnd);
    for (const a of [0x32, 0x33, 0x34]) M[a] = rnd(256);
    M[0x36] = rnd(10); M[0x37] = rnd(2); M[0x38] = rnd(2);
  } });
  add('piece_unpack', { cases: 600, outs: ['a', 'x', 'y'], setup: (M, c, rnd) => {
    tables(M, rnd); blockAt(M, rnd, 0x30, 0x31);
    M[0x37] = rnd(2);
    return { a: rnd(256) };
  } });
  add('piece_unpack_flip', { cases: 600, outs: ['a', 'x', 'y'], setup: (M, c, rnd) => {
    tables(M, rnd); blockAt(M, rnd, 0x30, 0x31);
    M[0x37] = 1;
    return { y: rnd(256) };
  } });
  add('half_copy', { outs: ['a', 'x', 'y'], setup: (M, c, rnd) => {
    blockAt(M, rnd, 0x30, 0x31); blockAt(M, rnd, 0x4823, 0x4824); blockAt(M, rnd, 0x482D, 0x482E);
  } });
};
