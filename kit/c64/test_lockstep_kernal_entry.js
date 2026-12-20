'use strict';
// A self-test of kit/c64/lockstep.js's timing on interrupts that come in through the KERNAL's entry
// (#1155). The program keeps the KERNAL banked in: CIA 1's timer interrupt comes through $FF48 to
// the handler $0314 names, which leaves by $EA81; CIA 2's timer NMI through $FE43 to the one $0318
// names, which returns with its own RTI. The machine (kit/c64/machine.js) runs the entry's cycles
// in its take: 29 or 30 for $FF48, 7 for $FE43. Each stretch's irqCycles has to hold them, so that
// its cycles hold only the main program's work: the cycle profiler (kit/cpu/profile.js) counts
// the entry as the interrupt's, and the two must agree stretch by stretch.
// Exits 1 on any failure. node kit/c64/test_lockstep_kernal_entry.js
const { Machine } = require('./machine.js');
const { Lockstep } = require('./lockstep.js');
const { Profiler, routines } = require('../cpu/profile.js');
let fails = 0;
const check = (what, ok, detail = '') => { if (!ok) fails++; console.log(ok ? 'ok  ' : 'FAIL', what, ok ? '' : detail); };

const CODE = {
  0x1000: [0x78,                       // sei
    0xA9, 0x36, 0x85, 0x01,            // lda #$36 : sta $01         the KERNAL and I/O in
    0xA9, 0x00, 0x8D, 0x14, 0x03,      // lda #$00 : sta $0314
    0xA9, 0x11, 0x8D, 0x15, 0x03,      // lda #$11 : sta $0315       the IRQ's handler at $1100
    0xA9, 0x80, 0x8D, 0x18, 0x03,      // lda #$80 : sta $0318
    0xA9, 0x11, 0x8D, 0x19, 0x03,      // lda #$11 : sta $0319       the NMI's at $1180
    0xA9, 0xDC, 0x8D, 0x04, 0xDC,      // lda #$DC : sta $DC04
    0xA9, 0x05, 0x8D, 0x05, 0xDC,      // lda #$05 : sta $DC05       CIA 1's timer A: 1,500 cycles
    0xA9, 0x81, 0x8D, 0x0D, 0xDC,      // lda #$81 : sta $DC0D       its interrupt on
    0xA9, 0x11, 0x8D, 0x0E, 0xDC,      // lda #$11 : sta $DC0E       started, continuous
    0xA9, 0x45, 0x8D, 0x04, 0xDD,      // lda #$45 : sta $DD04
    0xA9, 0x0F, 0x8D, 0x05, 0xDD,      // lda #$0F : sta $DD05       CIA 2's timer A: 3,909 cycles
    0xA9, 0x81, 0x8D, 0x0D, 0xDD,      // lda #$81 : sta $DD0D       its NMI on
    0xA9, 0x11, 0x8D, 0x0E, 0xDD,      // lda #$11 : sta $DD0E       started, continuous
    0x58,                              // cli
    0x4C, 0x60, 0x10],                 // jmp main
  0x1060: [0xEE, 0x00, 0x20,           // main: inc $2000
    0x20, 0x70, 0x10,                  // jsr work
    0x4C, 0x60, 0x10],                 // jmp main
  0x1070: [0xA2, 0x00, 0xCA, 0xD0, 0xFD,   // work: ldx #0 : dex : bne, 1,281 cycles
    0xAD, 0x00, 0x20, 0x8D, 0x01, 0x20,   // lda $2000 : sta $2001
    0x60],                             // rts
  0x1100: [0xAD, 0x0D, 0xDC,           // irq: lda $DC0D            acknowledged
    0xEE, 0x02, 0x20,                  // inc $2002
    0x4C, 0x81, 0xEA],                 // jmp $EA81                  the KERNAL's exit
  0x1180: [0x48,                       // nmi: pha
    0xAD, 0x0D, 0xDD,                  // lda $DD0D                  acknowledged
    0xEE, 0x03, 0x20,                  // inc $2003
    0x68, 0x40],                       // pla : rti
};

function port() {
  const M = new Uint8Array(65536), P = { M };
  P.irq = function () { P.io.ciaRead(0x0D); M[0x2002] = (M[0x2002] + 1) & 255; };     // $1100
  P.nmi = function () { P.io.cia2Read(0x0D); M[0x2003] = (M[0x2003] + 1) & 255; };    // $1180
  P.work = function () { M[0x2001] = M[0x2000]; };                                     // $1070
  P.main_loop = function* () {                                                          // $1060
    for (;;) {
      yield { cp: 0x1060 }; M[0x2000] = (M[0x2000] + 1) & 255;
      yield { cp: 0x1063 }; yield { cycles: 1281 }; P.work();
      yield { cp: 0x1066 };
    }
  };
  return P;
}

const ram = new Uint8Array(65536);
for (const [a, b] of Object.entries(CODE)) ram.set(b, +a);
const m = new Machine({ ram, pc: 0x1000, passAt: 0x1060, cia: true });
m.runUntilPass(q => q.passes >= 3);
const prof = new Profiler({ machine: m, routines: routines([[0x1060, 'main'], [0x1070, 'work'], [0x1100, 'irq'], [0x1180, 'nmi']]) });
const rows = [];
const ls = new Lockstep({ machine: m, port: port(), program: p => p.main_loop(), checkpoints: [0x1060, 0x1063, 0x1066],
  irqs: { 0x1100: 'irq', 0x1180: 'nmi' }, timing: s => rows.push(Object.assign(s, prof.take())) });
const r = ls.run({ passes: 300 });
prof.detach();
check('300 passes identical', r.ok && r.passes === 300, JSON.stringify(r.diffs[0] || r.diverged));
const irqs = rows.reduce((n, s) => n + s.irqs, 0), nmis = m.nmis;
check(`the IRQs and NMIs came (${irqs} interrupts in the stretches, ${nmis} NMIs since the start)`, irqs > 300 && nmis > 100);
const own = s => Object.values(s.self).reduce((x, y) => x + y, 0) + s.left;
const off = rows.filter(s => s.irq !== s.irqCycles);
check('each stretch\'s irqCycles holds its interrupts\' entries, as the profiler counts them', off.length === 0,
  off.length + ' of ' + rows.length + ' differ, the first by ' + (off.length ? off[0].irq - off[0].irqCycles : 0) + ' cycles');
const mixed = rows.filter(s => own(s) !== s.cycles);
check('each stretch\'s cycles are the main program\'s own work', mixed.length === 0,
  mixed.length + ' of ' + rows.length + ' differ, the first by ' + (mixed.length ? mixed[0].cycles - own(mixed[0]) : 0) + ' cycles');
// work: LDX #0, 256 turns of DEX and BNE, LDA, STA and RTS, 1,295 cycles, and the JSR's 6, whether
// or not an interrupt came in it
const work = rows.filter(s => s.from === 0x1063), cut = work.filter(s => s.irqs > 0);
check(`the call of work is 1,301 cycles in every pass, ${cut.length} of them with an interrupt in it`,
  work.length === 300 && cut.length > 50 && work.every(s => s.cycles === 1301), JSON.stringify([...new Set(work.map(s => s.cycles))]));
// the run over, the machine's own leave and stackMoved again: a wrapper left on would end two
// interrupts at one exit on the next run
ls.run({ passes: 5 });
check('the machine\'s leave and stackMoved its own again after each run',
  !Object.prototype.hasOwnProperty.call(m, 'leave') && !Object.prototype.hasOwnProperty.call(m, 'stackMoved'));
console.log(fails ? fails + ' failed' : 'all passed');
process.exitCode = fails ? 1 : 0;
