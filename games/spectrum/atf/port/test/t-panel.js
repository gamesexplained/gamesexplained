'use strict';
// The panels' routines checked alone against the game's (check.js).
const { check, prefetch } = require('./check.js');
const { KEY } = require('../../../../../kit/spectrum/machine.js');
const names = ['print_text', 'show_score', 'show_score_and_aircraft', 'move_over_map', 'show_heading', 'scanner_update', 'show_hud',
  'switches', 'sams', 'computer', 'message_line', 'draw_cockpit', 'colour_view', 'clear_view', 'landing_aids', 'automatic_landing'];
prefetch(names);
const any = (rnd, list) => list[rnd(list.length)];
let fails = 0;
for (const o of [
  { name: 'print_text', from: 'show_hud', cases: 300, setup: (c, rnd) => {
    const hl = any(rnd, [0x843F, 0xAEF6, 0xB1B7 + 3, 0xB6A3, 0xB79C, 0x7AB9, 0xB4CC]);
    c.regs.h = hl >> 8; c.regs.l = hl & 255; c.M[0xF2E4] = any(rnd, [0, 2, 4, 6]); c.M[0xF2DF] = rnd(256);
  } },
  { name: 'print_text', cases: 200 },
  { name: 'set_print_position', from: 'show_hud', cases: 200, setup: (c, rnd) => { c.regs.h = rnd(24); c.regs.l = rnd(42); } },
  { name: 'print_number_word', from: 'show_hud', cases: 200, setup: (c, rnd) => {
    c.regs.h = rnd(256); c.regs.l = rnd(256); c.regs.f = rnd(2); c.M[0xF2E4] = any(rnd, [0, 2, 4, 6]);
  } },
  { name: 'print_number_byte', from: 'show_hud', cases: 200, setup: (c, rnd) => { c.regs.a = rnd(256); c.regs.f = rnd(2); } },
  { name: 'show_score' }, { name: 'show_score_and_aircraft', from: 'show_hud', cases: 50 },
  { name: 'draw_cockpit', from: 'show_hud', cases: 30 },
  { name: 'colour_view', from: 'show_hud', cases: 30 },
  { name: 'clear_view', from: 'show_hud', cases: 30, setup: (c, rnd) => { c.regs.a = rnd(256); } },
  { name: 'move_over_map', cases: 400, setup: (c, rnd) => { c.M[0xFF18] = rnd(256); c.M[0xFF19] = rnd(32); c.M[0xFF16] = rnd(256); c.M[0xFF17] = rnd(256); } },
  { name: 'show_heading', cases: 200, setup: (c, rnd) => { c.M[0xFF18] = rnd(256); c.M[0xAB1D] = rnd(4) ? rnd(256) : c.M[0xFF18]; } },
  { name: 'scanner_update', cases: 300, setup: (c, rnd) => { c.M[0xAC8D] = rnd(2) ? 4 : rnd(8); c.M[0xAD8C] = rnd(8); c.M[0xFF18] = rnd(256); } },
  { name: 'scanner_draw', from: 'scanner_update', cases: 200, setup: (c, rnd) => {
    const x = rnd(2048), y = rnd(1024); c.M[0xFF0E] = x & 255; c.M[0xFF0F] = x >> 8; c.M[0xFF10] = y & 255; c.M[0xFF11] = y >> 8;
  } },
  { name: 'show_hud', cases: 300, setup: (c, rnd) => {
    for (const a of [0xAF07, 0xAF08, 0xAF09, 0xAF0A, 0xAF0B]) if (rnd(2)) c.M[a] = rnd(30);
    if (!rnd(4)) c.M[0xFF3B] = 0xFF;
  } },
  { name: 'switches', cases: 400, setup: (c, rnd) => {
    c.keys = [any(rnd, [KEY.T, KEY.C, KEY.U, KEY.SYMBOL, KEY.L, KEY.Q])];
    for (const a of [0xB027, 0xB028, 0xB029, 0xB02A, 0xB02B]) c.M[a] = rnd(2);
    c.M[0xBBB1] = rnd(2); c.M[0xFF0D] = rnd(3) ? rnd(40) : 0;
  } },
  { name: 'sams', cases: 600, setup: (c, rnd) => {
    const k = rnd(3);
    if (k === 0) { c.M[0xFF76] = 0; c.M[0xBBB1] = 0; for (let j = 0; j < 4; j++) c.M[0x9764 + 9 * j] = rnd(5) ? 0 : 1; }
    else { c.M[0xFF76] = 1; c.M[0xB1F6] = rnd(2); c.M[0xB1F7] = rnd(3); c.M[0xB1F9] = rnd(5); c.M[0xB1F8] = rnd(4);
      c.M[0xB1FA] = any(rnd, [0x38, 0xC8, 0x4A, 0xB6]); c.M[0xB1FB] = 0x50 - rnd(30); c.M[0xB1FC] = rnd(2) ? 0xE2 : 0xEC; c.M[0xB1FD] = 0xB1;
      if (rnd(2)) c.keys = [KEY.J]; }
  } },
  { name: 'computer', cases: 600, setup: (c, rnd) => {
    c.M[0xFF26] = (rnd(3) ? 0x80 : 0) | rnd(4);
    c.keys = [any(rnd, [KEY.ENTER, KEY.F, KEY.R, KEY.D, KEY.E, KEY.G, KEY.Q, KEY.Q, KEY.Q])];
    c.M[0xB6C4] = rnd(3); c.M[0xB318] = rnd(8); c.M[0xFF62] = rnd(3) ? rnd(256) : 0xFF; c.M[0xFF63] = rnd(64);
    if (!rnd(4)) c.M[0xFF3B] = 0xFF; c.M[0xFF3E] = (rnd(2) << 7) | rnd(5);
    if (rnd(2)) c.M[0xB68D + rnd(4)] = 0xFF; c.M[0xFF57] = rnd(2);
    const t = rnd(4); c.M[0xB273] = [0x76, 0x19, 0x0B, 0x51][t]; c.M[0xB274] = [0xB2, 0xB3, 0xB6, 0xB6][t];
    for (let k = 0; k < 64; k++) if (!rnd(4)) c.M[0x6500 + 6 * k] |= 0x40;
  } },
  { name: 'landing_aids', cases: 400, setup: (c, rnd) => {
    c.M[0xBBB4] = rnd(4); c.M[0xBBB3] = rnd(2); c.M[0xBBB2] = rnd(2);
    const base = 0x6500 + 6 * rnd(16);
    if (rnd(2)) { c.M[0xFF49] = c.M[base + 3]; c.M[0xFF4A] = c.M[base + 4]; c.M[0xFF4B] = c.M[base + 1]; c.M[0xFF4C] = c.M[base + 2]; }
    if (rnd(2)) { const x = c.M[base + 3] | c.M[base + 4] << 8, y = c.M[base + 1] | c.M[base + 2] << 8;
      const X = (x + rnd(100) - 50) & 0x7FF, Y = (y + rnd(100) - 50) & 0x3FF;
      c.M[0xFF0E] = X & 255; c.M[0xFF0F] = X >> 8; c.M[0xFF10] = Y & 255; c.M[0xFF11] = Y >> 8; }
    for (let k = 0; k < 64; k++) if (!rnd(3)) c.M[0x6500 + 6 * k] &= ~0x40;
    if (rnd(2)) c.M[0xFF08] = (c.M[0xFF06] + rnd(6)) & 255;
  } },
  { name: 'automatic_landing', cases: 400, setup: (c, rnd) => {
    c.M[0xBBB3] = 1; c.M[0xBBB5] = rnd(7); c.M[0xBD7A] = rnd(2); c.M[0xBD79] = rnd(3) ? 1 + rnd(5) : 0x50;
    const base = 0x6500 + 6 * rnd(16), x = c.M[base + 3] | c.M[base + 4] << 8, y = c.M[base + 1] | c.M[base + 2] << 8;
    c.M[0xFF49] = x & 255; c.M[0xFF4A] = x >> 8; c.M[0xFF4B] = y & 255; c.M[0xFF4C] = y >> 8;
    const X = (x + rnd(120) - 60) & 0x7FF, Y = (y + rnd(120) - 60) & 0x3FF;
    c.M[0xFF0E] = X & 255; c.M[0xFF0F] = X >> 8; c.M[0xFF10] = Y & 255; c.M[0xFF11] = Y >> 8;
    c.M[0xFF18] = rnd(256); c.M[0xBE06] = rnd(256); c.M[0xBE07] = rnd(12); c.M[0xBE08] = rnd(4) << 6; c.M[0xFF20] = rnd(32);
    c.M[0xFF19] = rnd(3) ? rnd(30) : 0; c.M[0xFF25] = rnd(2);
  } },
  { name: 'message_line', cases: 400, setup: (c, rnd) => {
    c.M[0xBF30] = rnd(3) ? 0 : rnd(3); c.M[0xBF35] = rnd(3) ? rnd(0x50) : 0x4F; c.M[0xBF31] = rnd(4);
    if (rnd(2)) { const w = c.M[0xFF08]; const msg = [0x10, 0x46, 0x41 + rnd(26), 1, 0x16, rnd(256), rnd(64), 2, 5, 0x20, 0x05];
      for (let k = 0; k < 6; k++) c.M[0x5C00 + ((w + k) & 255)] = any(rnd, msg); c.M[0xFF06] = (w + 1 + rnd(5)) & 255; }
  } },
  { name: 'object_detected', from: 'landing_aids', cases: 300, setup: (c, rnd) => {
    const k = rnd(64), hl = 0x6500 + 6 * k; c.regs.h = hl >> 8; c.regs.l = hl & 255;
    c.M[hl] = any(rnd, [0x80, 0x81, 0x82, 0x83, 0x84, 0x00, 0x01, 0xC0, 0x85]); c.M[0xFF0D] = rnd(3) ? 10 : 0;
    if (rnd(2)) c.M[0xFF08] = (c.M[0xFF06] + rnd(50)) & 255;
  } },
  { name: 'count_loss', from: 'landing_aids', cases: 100, setup: (c, rnd) => { c.regs.a = (rnd(2) << 7) | rnd(5); } },
  { name: 'count_destroyed', from: 'landing_aids', cases: 100, setup: (c, rnd) => { c.regs.a = (rnd(2) << 7) | rnd(5); } },
  { name: 'draw_small_map', from: 'computer', cases: 30 },
]) fails += check(o).fails;
process.exitCode = fails ? 1 : 0;
