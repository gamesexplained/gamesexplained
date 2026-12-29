'use strict';
// The kit's C64 as an NTSC machine (machine.js, ntsc: true): the raster of 263 lines of 65 cycles,
// where the raster interrupts fall, the cycles the video chip takes, a saved and restored machine,
// a recorded frame, and a port's polls in the lockstep; and the PAL machine left as it was. Exits 1
// on any failure. node kit/c64/test_machine_ntsc.js
const { Machine, LINE, LINES, FRAME } = require('./machine.js');
const { Lockstep, describe } = require('./lockstep.js');
let fails = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails++; };

// $1000: raster interrupts at line 100, the handler at $1100 counting them in $20; the main loop at
// $101F polls $D012 for line 200, counts a pass in $21 and polls until the line is left
function program(opts) {
  const ram = new Uint8Array(65536);
  ram.set([0xA9, 0x35, 0x85, 0x01, 0xA9, 0x00, 0x8D, 0xFE, 0xFF, 0xA9, 0x11, 0x8D, 0xFF, 0xFF,      // $01, $FFFE
    0xA9, 100, 0x8D, 0x12, 0xD0, 0xA9, 0x1B, 0x8D, 0x11, 0xD0, 0xA9, 0x01, 0x8D, 0x1A, 0xD0, 0x58, 0xEA, 0xEA], 0x1000);
  ram.set([0xAD, 0x12, 0xD0, 0xC9, 200, 0xD0, 0xF9, 0xE6, 0x21, 0xAD, 0x12, 0xD0, 0xC9, 200, 0xF0, 0xF9, 0x4C, 0x1F, 0x10], 0x1020);
  ram.set([0x48, 0xE6, 0x20, 0xA9, 0x01, 0x8D, 0x19, 0xD0, 0x68, 0x40], 0x1100);
  return new Machine(Object.assign({ ram, pc: 0x1000, passAt: 0x101F }, opts));
}

const n = program({ ntsc: true }), p = program({});
check(n.LINE === 65 && n.LINES === 263 && n.FRAME === 17095, 'an NTSC machine has 263 lines of 65 cycles');
check(p.LINE === LINE && p.LINES === LINES && p.FRAME === FRAME && FRAME === 19656, 'a PAL machine keeps 312 lines of 63, and so do the module\'s constants');
const seen = { n: [], p: [] };
n.onInterrupt = m => seen.n.push(m.cpu.cycles); p.onInterrupt = m => seen.p.push(m.cpu.cycles);
n.runCycles(170950); p.runCycles(196560);
check(n.frames === 10 && p.frames === 10, 'ten frames in 170,950 cycles on NTSC and 196,560 on PAL');
check(seen.n.length === 10 && seen.n.every((c, i) => Math.floor(c % 17095 / 65) === 100 && Math.floor(c / 17095) === i), 'an interrupt on line 100 of each NTSC frame');
check(seen.p.length === 10 && seen.p.every(c => Math.floor(c % 19656 / 63) === 100), 'and of each PAL frame');
let top = 0;
for (let i = 0; i < 400; i++) { n.runCycles(65); top = Math.max(top, n.line); }
check(top === 262, 'the last NTSC line is 262');

// the cycles the video chip takes: 25 bad lines of 43 a frame, and a sprite's 21 lines of 5
const held = o => {
  const ram = new Uint8Array(65536).fill(0xEA); ram.set([0x4C, 0x00, 0x10], 0x2000);
  const m = new Machine(Object.assign({ ram, pc: 0x1000, dma: true }, o.opts));
  m.vic[0x11] = 0x1B; if (o.sprites) { m.vic[0x15] = o.sprites; for (let i = 0; i < 8; i++) m.vic[1 + 2 * i] = 100; }
  let ran = 0; const step = m.cpu.run;
  m.cpu.run = function (q) { const c = this.cycles; const r = step.call(this, q); ran += this.cycles - c; return r; };
  m.runFrames(1); ran = 0; const c0 = m.cpu.cycles; m.runFrames(10);
  return Math.round((m.cpu.cycles - c0 - ran) / 10);
};
for (const [name, opts] of [['NTSC', { ntsc: true }], ['PAL', {}]]) {
  check(held({ opts }) === 25 * 43, name + ': the bad lines take 1,075 cycles a frame');
  check(held({ opts, sprites: 1 }) === 25 * 43 + 21 * 5, name + ': one sprite takes 105 more');
  check(held({ opts, sprites: 0xFF }) === 25 * 43 + 21 * 19, name + ': eight sprites take 399 more');
}

// saved and restored it is still an NTSC machine, and runs on the same
const r = Machine.restore(JSON.parse(JSON.stringify(n.save())));
check(r.ntsc && r.FRAME === 17095, 'a restored machine is still NTSC');
n.runCycles(50000); r.runCycles(50000);
check(n.cpu.cycles === r.cpu.cycles && n.cpu.pc === r.cpu.pc && n.ram.every((b, i) => b === r.ram[i]), 'and runs on as the one it was saved from');
const F = program({ ntsc: true }).screen().frame();
check(F.lines === 263 && F.cycles === 65, 'a recorded frame says it is NTSC, as C64.renderFrame takes it');
let threw = false; try { program({ ntsc: true, collide: true }); } catch (e) { threw = /collide/.test(e.message); }
check(threw, 'collide, whose beam is PAL\'s, is refused');

// a port of the program in the lockstep, its waits polled with bare yields
const m = program({ ntsc: true });
const P = { M: new Uint8Array(65536), io: {},
  *main() {
    const M = P.M;
    M[1] = 0x35; M[0xFFFE] = 0; M[0xFFFF] = 0x11;
    P.io.vicWrite(0x12, 100); P.io.vicWrite(0x11, 0x1B); P.io.vicWrite(0x1A, 1);
    for (;;) {
      yield { cp: 0x101F };
      while (P.io.vicRead(0x12) !== 200) yield;
      M[0x21]++;
      while (P.io.vicRead(0x12) === 200) yield;
    }
  },
  irq() { P.M[0x20]++; P.io.vicWrite(0x19, 1); } };
// (the first pass and the second both start in frame 0, and each after them a frame later)
const res = new Lockstep({ machine: m, port: P, program: Q => Q.main(), irqs: { 0x1100: 'irq' }, compare: [[2, 0xFF], [0x200, 0xFFFF]], chips: ['vic'] }).run({ passes: 50 });
check(res.ok && m.frames === 48, 'a port in the lockstep, fifty passes: ' + describe(res));
process.exit(fails ? 1 : 0);
