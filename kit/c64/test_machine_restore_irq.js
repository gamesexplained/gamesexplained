'use strict';
// A machine saved inside an interrupt that came through the KERNAL's entry, and restored: the
// copy leaves the handler by the KERNAL's exit ($EA81) as the machine does, though the simulator
// holds no ROM. The lockstep's irqBytes run such a copy on ahead from wherever the game stands,
// inside a handler too (kit/c64/lockstep.js, lookahead).
// Exits 1 on any failure. node kit/c64/test_machine_restore_irq.js
const { Machine, FRAME } = require('./machine.js');

let fails = 0;
const check = (ok, what) => { if (!ok) { fails++; console.log('FAIL ' + what); } };
const ram = new Uint8Array(65536);
// main ($1000): the handler at $1100 on raster line $80, then INC $2000 for ever
ram.set([0x78, 0xA9, 0x00, 0x8D, 0x14, 0x03, 0xA9, 0x11, 0x8D, 0x15, 0x03, 0xA9, 0x01, 0x8D, 0x1A, 0xD0,
  0xA9, 0x80, 0x8D, 0x12, 0xD0, 0xA9, 0x1B, 0x8D, 0x11, 0xD0, 0x58, 0xEE, 0x00, 0x20, 0x4C, 0x1B, 0x10], 0x1000);
// handler ($1100): acknowledge, wait 256 turns of DEX, INC $2001, leave by the KERNAL's exit
ram.set([0xA9, 0x01, 0x8D, 0x19, 0xD0, 0xA2, 0x00, 0xCA, 0xD0, 0xFD, 0xEE, 0x01, 0x20, 0x4C, 0x81, 0xEA], 0x1100);
const m = new Machine({ ram, pc: 0x1000 });
let n = 0;
while (!m.depth && n++ < 2 * FRAME) m.runCycles(1);
check(m.depth === 1, 'the machine never stood inside its handler');
const copy = Machine.restore(m.save());
for (const x of [m, copy]) {
  try { x.runCycles(3 * FRAME); } catch (e) { check(false, (x === m ? 'machine' : 'copy') + ': ' + e.message); }
}
check(copy.ram[0x2001] === m.ram[0x2001] && copy.ram[0x2000] === m.ram[0x2000],
  'the copy ran on unlike the machine: $2000-$2001 ' + [copy.ram[0x2000], copy.ram[0x2001]] + ', the machine ' + [m.ram[0x2000], m.ram[0x2001]]);
check(m.ram[0x2001] >= 3, 'the handler ran ' + m.ram[0x2001] + ' times in three frames');
console.log(fails ? fails + ' failed' : 'machine restored inside a KERNAL interrupt: ok');
process.exitCode = fails ? 1 : 0;
