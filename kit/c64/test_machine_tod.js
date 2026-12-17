'use strict';
// A self-test of kit/c64/machine.js's time-of-day clocks (tod: true), against the rules in
// kit/skills/c64/c64-reference ("The time-of-day clock counts in decimal digits"): BCD digits, a
// 50 Hz mains input, so a clock left at 60 Hz (control register A's bit 7 clear) counts one of its
// seconds every 1.2 seconds, and reading the hours holds all four registers until the tenths are
// read. Also: writing the hours stops the clock and writing the tenths starts it, the hours roll
// from 11 to 12 with the PM bit, control register B's bit 7 sends the writes to the alarm, the
// clock survives save() and restore(), and without tod the registers read 0. Exits 1 on any
// failure.
//   node kit/c64/test_machine_tod.js
const { Machine } = require('./machine.js');
let fails = 0;
const check = (what, ok, detail = '') => { if (!ok) { fails++; console.log('FAIL', what, detail); } else console.log('ok  ', what); };
const hex = v => '$' + v.toString(16).toUpperCase().padStart(2, '0');
const SECOND = 985248;

function machine(opts) {
  const ram = new Uint8Array(65536);
  ram.set([0x4C, 0x00, 0x10], 0x1000);                       // JMP $1000
  return new Machine(Object.assign({ ram, pc: 0x1000, cia: true, tod: true }, opts));
}
const clock = (m, base = 0xDC08) => [3, 2, 1, 0].map(i => m.ioRead(base + i));   // hours first: held, then let go
const time = (m, base) => clock(m, base).map(hex).join(' ');

let m = machine({ tod: false });
m.runCycles(2 * SECOND);
check('without tod the clock reads 0', clock(m).every(v => v === 0), time(m));

m = machine();
m.runCycles(Math.round(12.05 * SECOND));
check('12 seconds with the 60 Hz setting read as 10 seconds', time(m) === '$00 $00 $10 $00', time(m));
check('CIA 2 has a clock of its own, counting the same', time(m, 0xDD08) === '$00 $00 $10 $00', time(m, 0xDD08));

m = machine();
m.ioWrite(0xDC0E, 0x80);
m.runCycles(Math.round(12.05 * SECOND));
check('12 seconds with the 50 Hz setting read as 12, in BCD', time(m) === '$00 $00 $12 $00', time(m));

m = machine();
m.ioWrite(0xDC0E, 0x80);
m.runCycles(Math.round(3.05 * SECOND));
const held = m.ioRead(0xDC0B);
m.runCycles(2 * SECOND);
const sec = m.ioRead(0xDC09), tenths = m.ioRead(0xDC08), after = m.ioRead(0xDC09);
check('reading the hours holds the seconds until the tenths are read', held === 0 && sec === 0x03 && tenths === 0 && after === 0x05,
      [held, sec, tenths, after].map(hex).join(' '));

m = machine();
m.ioWrite(0xDC0E, 0x80);
m.ioWrite(0xDC0B, 0x01); m.ioWrite(0xDC0A, 0x00); m.ioWrite(0xDC09, 0x00);
m.runCycles(2 * SECOND);
check('writing the hours stops the clock', time(m) === '$01 $00 $00 $00', time(m));
m.ioWrite(0xDC08, 0x00);
m.runCycles(Math.round(1.05 * SECOND));
check('writing the tenths starts it', time(m) === '$01 $00 $01 $00', time(m));

m = machine();
m.ioWrite(0xDC0E, 0x80);
m.ioWrite(0xDC0B, 0x11); m.ioWrite(0xDC0A, 0x59); m.ioWrite(0xDC09, 0x59); m.ioWrite(0xDC08, 0x09);
m.runCycles(Math.round(0.15 * SECOND));
check('11:59:59.9 AM rolls to 12:00:00.0 PM', time(m) === '$92 $00 $00 $00', time(m));
m.ioWrite(0xDC0B, 0x92); m.ioWrite(0xDC0A, 0x59); m.ioWrite(0xDC09, 0x59); m.ioWrite(0xDC08, 0x09);
m.runCycles(Math.round(0.15 * SECOND));
check('12:59:59.9 PM rolls to 1:00:00 PM', time(m).startsWith('$81 $00 $00'), time(m));

m = machine();
m.ioWrite(0xDC0E, 0x80);
m.ioWrite(0xDC0F, 0x80); m.ioWrite(0xDC09, 0x30);
m.runCycles(Math.round(1.05 * SECOND));
check('with control register B\'s bit 7 set a write goes to the alarm', time(m) === '$00 $00 $01 $00', time(m));

m = machine();
m.ioWrite(0xDC0E, 0x80);
m.runCycles(Math.round(2.05 * SECOND));
const r = Machine.restore(m.save());
r.runCycles(Math.round(2 * SECOND));
check('save() and restore() keep the clock, running', time(r) === '$00 $00 $04 $00', time(r));

if (fails) { console.log(fails + ' FAILED'); process.exit(1); }
console.log('all ok');
