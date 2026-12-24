'use strict';
// A self-test of kit/c64/machine.js's stackData and of kit/c64/lockstep.js on such a machine: a
// raster interrupt whose handler sorts with the stack page, as a sprite multiplexer can. It points
// the stack low (LDX, TXS), pulls and pushes there, puts the pointer back and returns. Without
// stackData the TXS reads as a restart that leaves the interrupt; with it the interrupt runs on to
// its RTI, on the machine, on a restored copy, and in the lockstep, where a port of it stays in step
// and what the handler writes after the sort is the handler's. A restart outside the routine still
// leaves the interrupt.
// Exits 1 on any failure. node kit/c64/test_machine_stack_data.js
const { Machine } = require('./machine.js');
const { Lockstep, describe } = require('./lockstep.js');
let fails = 0;
const check = (what, ok, detail = '') => { if (!ok) fails++; console.log(ok ? 'ok  ' : 'FAIL', what, ok ? '' : detail); };

const START = [0x78, 0xA9, 0x35, 0x85, 0x01,   // sei : lda #$35 : sta $01
  0xA9, 0x00, 0x8D, 0xFE, 0xFF, 0xA9, 0x11, 0x8D, 0xFF, 0xFF,   // the handler at $1100
  0xA9, 0x40, 0x8D, 0x12, 0xD0, 0xA9, 0x1B, 0x8D, 0x11, 0xD0,   // line 64
  0xA9, 0x01, 0x8D, 0x1A, 0xD0, 0xA2, 0xF0, 0x9A, 0x58, 0x4C, 0x40, 0x10];
const MAIN = [0xEE, 0x00, 0x20, 0x20, 0x60, 0x10, 0x4C, 0x40, 0x10];   // $1040 inc $2000 : jsr $1060 : jmp $1040
const WORK = [0xAD, 0x31, 0x20, 0x8D, 0x02, 0x20, 0x60];               // $1060 lda $2031 : sta $2002 : rts
const HANDLER = [0x48, 0x8A, 0x48, 0xA9, 0x01, 0x8D, 0x19, 0xD0,       // pha : txa : pha : lda #$01 : sta $D019
  0x20, 0x80, 0x11,                                                    // jsr sort
  0xEE, 0x31, 0x20,                                                    // inc $2031, after the sort
  0x68, 0xAA, 0x68, 0x40];                                             // pla : tax : pla : rti
const SORT = [0xBA, 0x8E, 0x20, 0x20, 0xA2, 0x30, 0x9A,                // $1180 tsx : stx $2020 : ldx #$30 : txs
  0x68, 0x8D, 0x30, 0x20, 0x69, 0x01, 0x48,                            // pla : sta $2030 : adc #$01 : pha
  0xAE, 0x20, 0x20, 0x9A, 0x60];                                       // ldx $2020 : txs : rts
const SORTS = [[0x1180, 0x1180 + SORT.length - 1]];
const machine = stackData => {
  const ram = new Uint8Array(65536);
  ram.set(START, 0x1000); ram.set(MAIN, 0x1040); ram.set(WORK, 0x1060); ram.set(HANDLER, 0x1100); ram.set(SORT, 0x1180);
  return new Machine({ ram, pc: 0x1000, passAt: 0x1040, stackData });
};
function count(m, frames) {
  const seen = { taken: 0, returned: 0, early: 0 };
  m.onInterrupt = () => { seen.taken++; };
  m.onReturn = (mm, v, cycles) => { seen.returned++; if (cycles < 60) seen.early++; };
  m.runFrames(frames);
  return seen;
}
{
  const s = count(machine(), 20);
  check('unnamed, the sort reads as a restart: every interrupt ends at its TXS', s.taken >= 19 && s.early === s.taken, JSON.stringify(s));
  const m = machine(SORTS), t = count(m, 20);
  check('named, every interrupt runs to its RTI', t.taken >= 19 && t.returned === t.taken && t.early === 0 && m.depth === 0, JSON.stringify(t));
  check('and the handler did its work after the sort', m.ram[0x2031] === t.taken, m.ram[0x2031]);
  const r = Machine.restore(m.save()), u = count(r, 20);
  check('a restored machine keeps the names', u.taken === 20 && u.early === 0, JSON.stringify(u));
}
{
  const m = machine(SORTS);
  m.ram[0x1100 + 8] = 0x4C; m.ram[0x1109] = 0xC0; m.ram[0x110A] = 0x11;     // jmp $11C0 instead of the sort
  m.ram.set([0xA2, 0x00, 0x9A, 0x58, 0x4C, 0x40, 0x10], 0x11C0);            // ldx #$00 : txs : cli : jmp main
  const s = count(m, 20);
  check('a restart outside the routine still leaves the interrupt', s.taken >= 19 && s.early === s.taken, JSON.stringify(s));
}
for (const named of [true, false]) {
  const m = machine(named ? SORTS : []);
  m.runPasses(200);
  const M = new Uint8Array(65536), P = { M,
    irq() { P.io.vicWrite(0x19, 1); M[0x2020] = m.ram[0x2020]; const v = M[0x2030] = M[0x0131]; M[0x0131] = v + 1; M[0x2031]++; },
    * main() { for (;;) { yield { cp: 0x1040 }; M[0x2000]++; yield { cp: 0x1043 }; M[0x2002] = P.io.irqByte(0x2031); } } };
  const ls = new Lockstep({ machine: m, port: P, program: Q => Q.main(), checkpoints: [0x1040, 0x1043], irqs: { 0x1100: 'irq' }, irqBytes: [0x2031] });
  const r = ls.run({ passes: 40000 });
  if (named) {
    check('the lockstep: ' + r.passes + ' passes identical, ' + m.ram[0x2031] + ' interrupts', r.ok && r.passes === 40000 && m.ram[0x2031] > 50, describe(r));
  } else check('unnamed, the lockstep parts', !r.ok, describe(r));
}
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
