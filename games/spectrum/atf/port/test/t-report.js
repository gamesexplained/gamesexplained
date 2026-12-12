'use strict';
// The war reports' routines checked alone against the game's (check.js), from the moments of
// flight, with their inputs made: the figures they print, the objects the intelligence map names.
const { check, prefetch } = require('./check.js');
prefetch(['show_hud']);
const any = (rnd, list) => list[rnd(list.length)];
const figures = (c, rnd) => { for (let k = 0; k < 0x1E; k++) c.M[0x6680 + k] = rnd(3) ? rnd(12) : rnd(256); };
let fails = 0;
for (const o of [
  { name: 'report_screen', from: 'show_hud', cases: 20, setup: (c, rnd) => { c.regs.f = rnd(2); } },
  { name: 'print_row_of_5', from: 'show_hud', cases: 60, setup: (c, rnd) => {
    figures(c, rnd); c.regs.h = 0x66; c.regs.l = any(rnd, [0x80, 0x85]); c.regs.c = rnd(2); } },
  { name: 'print_pairs_of_5', from: 'show_hud', cases: 60, setup: (c, rnd) => {
    figures(c, rnd); c.regs.h = 0x66; c.regs.l = any(rnd, [0x8A, 0x94]); c.regs.c = rnd(2);
    c.M[0x7CF6] = rnd(24); c.M[0x7CF7] = rnd(20); } },
  { name: 'print_kind_symbol', from: 'show_hud', cases: 60, setup: (c, rnd) => { c.regs.a = rnd(2) * rnd(256); c.regs.b = rnd(6); } },
  { name: 'print_two_digits', from: 'show_hud', cases: 100, setup: (c, rnd) => { c.regs.a = rnd(2) ? rnd(10) : rnd(256); } },
  { name: 'divide_by_100', from: 'show_hud', cases: 200, outs: ['hl', 'de'], setup: (c, rnd) => {
    const v = rnd(2) ? rnd(401) : rnd(65536); c.regs.h = v >> 8; c.regs.l = v & 255; } },
  { name: 'divide_by_6', from: 'show_hud', cases: 200, outs: ['b', 'c'], setup: (c, rnd) => { c.regs.a = rnd(256); } },
  { name: 'map_byte_pixels', from: 'show_hud', cases: 200, outs: ['b', 'c', 'hl'], setup: (c, rnd) => {
    c.regs.a = rnd(256); c.regs.b = rnd(256); c.regs.c = rnd(256); } },
  { name: 'next_character_row', from: 'show_hud', cases: 200, outs: ['hl'], setup: (c, rnd) => {
    c.regs.h = 0x40 + rnd(0x18); c.regs.l = rnd(256); } },
  { name: 'copy_installation_name', from: 'show_hud', cases: 50, setup: (c, rnd) => {
    c.regs.a = 1 + rnd(5); c.regs.d = 0x77; c.regs.e = any(rnd, [0x28, 0x63]); } },
  { name: 'clear_map_colours', from: 'show_hud', cases: 10 },
  { name: 'identify_targets', from: 'show_hud', cases: 300, setup: (c, rnd) => {
    for (let k = 0; k < 0x40; k++) { const a = 0x6500 + 6 * k; if (c.M[a] < 0xFE && rnd(2)) c.M[a] ^= 0x40; }
    if (!rnd(6)) for (let k = 0; k < 0x40; k++) c.M[0x6500 + 6 * k] |= 0x40;
    c.M[0xFF6A] = rnd(256); } },
]) fails += check(o).fails;
process.exitCode = fails ? 1 : 0;
