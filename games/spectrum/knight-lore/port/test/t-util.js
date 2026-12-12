'use strict';
// The helpers and the main program's own routines, each against the game's.
const { check } = require('./check.js');
let fails = 0;
const c = o => { fails += check(o).fails; };
c({ name: 'add_a_hl', from: 'play_note', outs: ['hl', 'a'], cases: 30, setup: (k, r) => { k.regs.a = r(256); k.regs.h = r(256); k.regs.l = r(256); } });
c({ name: 'multiply', from: 'build_room', outs: ['hl', 'a', 'bc'], cases: 30, setup: (k, r) => { k.regs.a = r(256); k.regs.d = r(256); k.regs.e = r(256); } });
c({ name: 'clear_buffer', from: 'build_room', cases: 3 });
c({ name: 'copy_buffer', from: 'build_room', cases: 5, setup: (k, r) => { for (let a = 0xD8F3; a < 0xF0F3; a++) k.M[a] = r(256); } });
c({ name: 'clear_screen', from: 'build_room', cases: 3 });
c({ name: 'clear_redraw_flags', from: 'build_room', cases: 5 });
c({ name: 'read_keys', from: 'read_controls', outs: ['a', 'zf'], cases: 20 });
process.exitCode = fails ? 1 : 0;
