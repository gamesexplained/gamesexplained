'use strict';
// A self-test of kit/c64/machine.js's timer B counting timer A's underflows (control register B's
// bits 5-6, %10), against what kit/skills/c64/c64-reference records from VICE ("Timer B can count
// timer A"): with timer A's latch at 8, one unit of B is 9 cycles. Also: B stands still while A
// does, a one-shot A gives it one unit, B's interrupt comes on its cycle, and the timers survive
// save() and restore(). Exits 1 on any failure.
//   node kit/c64/test_machine_chain.js
const { Machine } = require('./machine.js');
let fails = 0;
const check = (what, ok, detail = '') => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + what, ok ? '' : detail); };

function machine() {
  const ram = new Uint8Array(65536);
  ram.set([0x4C, 0x00, 0x10], 0x1000);                       // JMP $1000
  ram.set([0x2C, 0x0D, 0xDC, 0x40], 0x1100); ram.set([0x00, 0x11], 0xFFFE);   // BIT $DC0D, RTI: the IRQ
  const m = new Machine({ ram, pc: 0x1000, port: { dir: 0x2F, data: 0x35 }, cia: true });
  m.cpu.i = 0;
  return m;
}
const start = (m, a, b, crA, crB) => {
  m.ioWrite(0xDC0D, 0x7F); m.ioWrite(0xDC0D, 0x82);
  m.ioWrite(0xDC04, a & 255); m.ioWrite(0xDC05, a >> 8); m.ioWrite(0xDC06, b & 255); m.ioWrite(0xDC07, b >> 8);
  m.ioWrite(0xDC0E, crA); m.ioWrite(0xDC0F, crB);
};
// the cycles from here to each of B's interrupts in the next n; one waits for the instruction under
// way, so it can come a few cycles late
const times = (m, n) => { const c0 = m.cpu.cycles, at = []; m.onInterrupt = () => at.push(m.cpu.cycles - c0); m.runCycles(n); m.onInterrupt = null; return at; };
const near = (at, want) => at.length === want.length && at.every((c, i) => c >= want[i] && c <= want[i] + 8);

let m = machine(), at;
start(m, 8, 0x40, 0x51, 0x59);
at = times(m, 3000);
check('timer A at 8 and B at $40, one-shot: one interrupt, after 65 units of 9 cycles', near(at, [585]), at.join(', '));
check('and B has stopped', !(m.cia[0].cr[1] & 1));

m = machine();
start(m, 8, 0x40, 0x51, 0x19);
at = times(m, 3000);
check('without the bits B counts cycles', near(at, [65]), at.join(', '));

m = machine();
start(m, 8, 10, 0x51, 0x51);
at = times(m, 400);
check('left running, B interrupts every 11 units', near(at, [99, 198, 297, 396]), at.join(', '));

m = machine();
start(m, 8, 2, 0x10, 0x59);
at = times(m, 2000);
check('B stands still while A does', !at.length && m.ioRead(0xDC06) === 2, 'B at ' + m.ioRead(0xDC06));

m = machine();
start(m, 8, 2, 0x19, 0x59);
at = times(m, 2000);
check('a one-shot A gives B one unit', !at.length && m.ioRead(0xDC06) === 1, 'B at ' + m.ioRead(0xDC06));

m = machine();
start(m, 8, 0x40, 0x51, 0x59);
m.runCycles(300);
const r = Machine.restore(m.save()), a = times(m, 3000), b = times(r, 3000);
check('save() and restore() keep the count', a.length === 1 && a[0] === b[0], a + ' and ' + b);
process.exitCode = fails ? 1 : 0;
