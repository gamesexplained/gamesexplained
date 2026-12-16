// The sound: the game's request to the music driver, ported (tune_start), and the driver itself
// ($E000-$E82A, with its tables and tunes after it to $EFFF), the game's own code run on the kit's
// 6502 over the port's memory, its writes going to the SID through P.io. A music driver run on the
// kit's processor counts as a port (kit/skills/core/70-minisite, "The sound"); the page carries the
// driver's bytes for it, as the How it works page's player does. The driver runs once a frame from
// the interrupts (music_tick: title_irq on the title, panel_irq in play), and the main program asks
// for tunes and sounds through $FF, which the driver reads and clears.
(function (root) {
'use strict';
const G = root.SWGroups = root.SWGroups || {};
// the driver's request, which the main program writes and the driver (in the interrupt) clears
root.SWIrqBytes = (root.SWIrqBytes || []).concat([0xFF]);
G.sound = function (P) {
  const M = P.M, io = P.io;
  let cpu = null;
  const core = () => {
    if (cpu) return cpu;
    const { CPU } = root.C64Cpu || require('../../../../../kit/cpu/cpu6502.js');
    const B = new Uint8Array(65536);
    for (const a of P.IRQ_SET) B[a] = 1;
    class SoundCPU extends CPU {
      rd(a) { return B[a] && this.rk[a >>> 8] === this.rk[2] ? P.irqByte(a) : super.rd(a); }
      rdz(a) { return B[a] ? P.irqByte(a) : super.rdz(a); }
    }
    cpu = new SoundCPU(M, { port: { dir: 0x2F, data: M[1] }, io: { read: a => io.read(a), write: (a, v) => io.write(a, v) } });
    return cpu;
  };
  // A routine of the driver, run on the core; its cycles counted for the page's clock (P.NI.sound
  // from the interrupt, P.N.sound from the main program).
  const run = (address, r) => {
    const c = core();
    c.portWrite(0, 0x2F); c.portWrite(1, M[1]);
    // its own stack, in the lower half of the stack page, clear of a stand-in's (the tests')
    const regs = { d: 0, sp: 0x7F };
    for (const k of ['a', 'x', 'y', 'c']) if (r && r[k] !== undefined) regs[k] = r[k];
    const start = c.cycles;
    c.call(address, regs, { maxSteps: 200000 });
    P.count('sound', c.cycles - start);
    return { a: c.a, x: c.x, y: c.y };
  };
  // music_play ($E000): the driver's frame.
  P.music_play = r => run(0xE000, r);
  // music_tick ($5410): music_play, from the interrupts.
  P.music_tick = r => P.music_play(r);
  // tune_start ($5400): tune or sound A asked for in $FF. A request of 7 or more (a sound) always
  // goes through; a tune (below 7) only when it is not the one asked for last (tune_current).
  P.tune_start = function (r) {
    const a = r.a;
    if (a < 7) {
      if (a === M[0x540F]) return { a };
      M[0x540F] = a;
    }
    P.store(0xFF, a);
    return { a };
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
