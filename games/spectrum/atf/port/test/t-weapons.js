'use strict';
// The weapons' routines checked alone against the game's (check.js).
const { check, prefetch } = require('./check.js');
const names = ['weapons', 'draw_missile_type', 'new_shell', 'move_shells', 'draw_shells', 'shells_hit_aircraft', 'launch_asraam',
  'move_asraam', 'draw_asraam', 'asraam_hits', 'launch_maverick', 'move_maverick', 'draw_maverick', 'maverick_hits', 'hit_target',
  'far_hit_burst'];
prefetch(names);
const { KEY } = require('../../../../../kit/spectrum/machine.js');
// a target locked: from the installations ($6500, six bytes each: kind, Y, X, strength) or anywhere
const target = (c, rnd) => {
  const ix = 0x6500 + 6 * rnd(64);
  let X = c.M[ix + 3] | c.M[ix + 4] << 8, Y = c.M[ix + 1] | c.M[ix + 2] << 8;
  if (!rnd(3)) { X = (c.M[0xFF0E] | c.M[0xFF0F] << 8) + rnd(31) - 15; Y = (c.M[0xFF10] | c.M[0xFF11] << 8) + rnd(31) - 15; }
  c.M[0xFF30] = X & 255; c.M[0xFF31] = (X >> 8) & 7; c.M[0xFF32] = Y & 255; c.M[0xFF33] = (Y >> 8) & 3;
};
const installationAt = (c, rnd, X, Y) => {
  const ix = 0x6500 + 6 * rnd(64);
  c.M[ix] = [0, 1, 2, 0x81, 0x82, 0xC1][rnd(6)]; c.M[ix + 1] = Y & 255; c.M[ix + 2] = Y >> 8; c.M[ix + 3] = X & 255; c.M[ix + 4] = X >> 8;
  c.M[ix + 5] = rnd(256);
};
// a Maverick in flight: homing in the view, off to a side, or over the map near its target
const mav = (c, rnd) => {
  c.M[0xA721] = 1; c.M[0xA6FB] = rnd(4) ? 40 : 0; c.M[0xA6FC] = 0;
  const k = rnd(3);
  c.M[0xA6F9] = k === 2 ? 1 : 0; c.M[0xA6FA] = k === 0 ? 0 : [1, 2, 3][rnd(3)];
  c.M[0xA6FE] = rnd(64); c.M[0xA6FD] = rnd(256); c.M[0xA703] = (c.M[0xA6FD] + rnd(41) - 20) & 255;
  c.M[0xA704] = (c.M[0xA6FE] + rnd(16) - 2) & 255; c.M[0xA709] = rnd(2); c.M[0xFF5F] = rnd(2);
  const X = rnd(2048), Y = rnd(1024), dx = rnd(3) ? rnd(5) - 2 : 0, dy = rnd(3) ? rnd(5) - 2 : 0;
  c.M[0xA705] = X & 255; c.M[0xA706] = X >> 8; c.M[0xA707] = Y & 255; c.M[0xA708] = Y >> 8;
  c.M[0xA6FF] = (X + dx) & 255; c.M[0xA700] = ((X + dx) >> 8) & 7; c.M[0xA701] = (Y + dy) & 255; c.M[0xA702] = ((Y + dy) >> 8) & 3;
  if (rnd(2)) installationAt(c, rnd, X, Y);
  c.M[0xFF39] = 1; c.M[0xFF3A] = rnd(100);
};
let fails = 0;
for (const o of [
  { name: 'weapons', cases: 400 },
  { name: 'draw_missile_type' }, { name: 'new_shell' }, { name: 'move_shells' }, { name: 'draw_shells' },
  { name: 'shells_hit_aircraft' }, { name: 'launch_asraam' }, { name: 'move_asraam' }, { name: 'draw_asraam' },
  { name: 'asraam_hits' }, { name: 'launch_maverick' }, { name: 'move_maverick' }, { name: 'draw_maverick' },
  { name: 'maverick_hits' }, { name: 'hit_target' }, { name: 'far_hit_burst' },
  // made moments: the missiles launched, the hits close, the burst on the horizon
  { name: 'weapons', cases: 300, setup: (c, rnd) => {
    c.keys = rnd(4) ? [KEY.M] : [KEY.M, KEY.N]; c.M[0xFF39] = rnd(2); c.M[0xFF37] = rnd(4); c.M[0xFF38] = rnd(3);
    c.M[0xA720] = rnd(4) ? 0 : 1; c.M[0xA721] = rnd(4) ? 0 : 1; c.M[0xFF4F] = rnd(5) ? 0 : 3; c.M[0xA71F] = rnd(2);
    c.M[0xFF3B] = rnd(4) ? rnd(32) : 0xFF; c.M[0xFF5F] = rnd(2); c.M[0xFF60] = rnd(256); c.M[0xFF61] = rnd(64);
    target(c, rnd); c.M[0xFF1B] |= rnd(2); c.M[0xFF2A] = rnd(3) ? 0x60 : rnd(0x40); c.M[0xA19F] = rnd(3) ? 0 : 1;
  } },
  { name: 'launch_maverick', from: 'weapons', cases: 200, setup: (c, rnd) => {
    c.M[0xFF38] = 1 + rnd(3); c.M[0xFF5F] = rnd(2); c.M[0xFF60] = rnd(256); c.M[0xFF61] = rnd(64); target(c, rnd);
  } },
  { name: 'launch_asraam', from: 'weapons', cases: 60 },
  { name: 'new_shell', from: 'weapons', cases: 200, setup: (c, rnd) => {
    c.M[0xFF1A] = [0, 1, 2, 3, 4, 0xFF, 0xFE, 0xFD, 0x80][rnd(9)];
    for (let k = 0; k < 4; k++) c.M[0xA1A0 + 6 * k] = rnd(3) ? rnd(4) : 0;
  } },
  { name: 'shells_hit_aircraft', cases: 300, setup: (c, rnd) => {
    for (let k = 0; k < 4; k++) {
      const ix = 0x9764 + 9 * k, hl = 0xA1A0 + 6 * k;
      c.M[ix] = rnd(3) ? 1 : rnd(3);
      c.M[ix + 3] = rnd(256); c.M[ix + 4] = 3 + rnd(60);
      c.M[hl] = 1 + rnd(3); c.M[hl + 1] = (c.M[ix + 3] + rnd(17) - 8) & 255; c.M[hl + 2] = (c.M[ix + 4] + rnd(9) - 4) & 255;
    }
  } },
  { name: 'asraam_hits', cases: 300, setup: (c, rnd) => {
    c.M[0xA720] = 1; c.M[0xFF5F] = rnd(2); c.M[0xFF71] = rnd(3) ? 1 : 5; c.M[0xFF60] = rnd(256); c.M[0xFF61] = rnd(64);
    c.M[0xA37E] = (c.M[0xFF61] - rnd(12) + 2) & 255; c.M[0xA37D] = (c.M[0xFF60] + rnd(33) - 16) & 255;
    for (let k = 0; k < 4; k++) {
      const ix = 0x9764 + 9 * k;
      c.M[ix] = rnd(2); c.M[ix + 3] = (c.M[0xA37D] + rnd(17) - 8) & 255; c.M[ix + 4] = (c.M[0xA37E] + rnd(9) - 4) & 255;
    }
    c.M[0xFF0E] = rnd(256); c.M[0xFF0F] = rnd(8); c.M[0xFF10] = rnd(256); c.M[0xFF11] = rnd(4);
    if (rnd(2)) installationAt(c, rnd, (c.M[0xFF0F] << 8 | c.M[0xFF0E]) & 0xFFF0 | 8, (c.M[0xFF11] << 8 | c.M[0xFF10]) & 0xFFF0 | 8);
  } },
  { name: 'move_maverick', cases: 300, setup: (c, rnd) => mav(c, rnd) },
  { name: 'maverick_hits', cases: 300, setup: (c, rnd) => mav(c, rnd) },
  { name: 'draw_maverick', cases: 100, setup: (c, rnd) => mav(c, rnd) },
  { name: 'move_asraam', cases: 200, setup: (c, rnd) => {
    c.M[0xA720] = 1; c.M[0xA37E] = rnd(64); c.M[0xA37D] = rnd(256); c.M[0xFF1B] = rnd(256);
  } },
  { name: 'hit_target', from: 'weapons', cases: 400, setup: (c, rnd) => {
    const n = rnd(64), ix = 0x6500 + 6 * n;
    let X = c.M[ix + 3] | c.M[ix + 4] << 8, Y = c.M[ix + 1] | c.M[ix + 2] << 8;
    if (!rnd(8)) { X = rnd(2048); Y = rnd(1024); }
    c.regs.h = X >> 8; c.regs.l = X & 255; c.regs.d = Y >> 8; c.regs.e = Y & 255;
    if (!rnd(6)) { c.M[0xFF12] = X & 255; c.M[0xFF13] = X >> 8; c.M[0xFF14] = Y & 255; c.M[0xFF15] = Y >> 8; }
    c.M[0xFF39] = rnd(2); c.M[0xFF3A] = rnd(100); if (rnd(3)) c.M[ix + 5] = rnd(256);
  } },
  { name: 'far_hit_burst', cases: 100, setup: (c, rnd) => { c.M[0xFF77] = 1; c.M[0xA992] = 1 + rnd(13); } },
]) fails += check(o).fails;
process.exitCode = fails ? 1 : 0;
