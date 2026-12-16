// The music driver ($E000-$E833): start_tune ($E000, the tune or sound in A) from the main
// program, and music_play ($E003) from game_frame_band once a frame, the game's own code run on
// the kit's 6502 over the port's memory, its writes going to the SID through P.io. A music driver
// run on the kit's processor counts as a port (kit/skills/core/70-minisite, "The sound"); the page
// carries the driver's bytes for it, as its music player does.
(function (root) {
'use strict';
const G = root.JackGroups = root.JackGroups || {};
G.sound = function (P) {
  const M = P.M, io = P.io;
  let cpu = null, start = 0, running = 0;
  const core = () => {
    if (cpu) return cpu;
    const { CPU } = root.C64Cpu || require('../../../../../kit/cpu/cpu6502.js');
    const B = new Uint8Array(65536);
    for (const a of P.IRQ_SET) B[a] = 1;
    class SoundCPU extends CPU {
      rd(a) { return B[a] && this.rk[a >>> 8] === this.rk[2] ? P.irqByte(a) : super.rd(a); }
      // before each instruction, a page's clock may take the interrupts that fall due inside the
      // routine (io.between): it pays the cycles to here, which are then not counted again
      step() { if (io.between && io.between(this.cycles - start)) start = this.cycles; return super.step(); }
    }
    const within = () => { if (io.within) io.within(cpu.cycles - start); };
    cpu = new SoundCPU(M, { port: { dir: 0x2F, data: M[1] }, io: { read: a => (within(), io.read(a)), write: (a, v) => (within(), io.write(a, v)) } });
    return cpu;
  };
  // A routine of the driver, run on the core; its cycles counted for the page's clock. One that
  // comes inside another (io.between) runs on the core's stack below it, and the other goes on.
  const run = (address, r, counts) => {
    const c = core();
    const outer = running++ ? { pc: c.pc, sp: c.sp, a: c.a, x: c.x, y: c.y, p: c.p, start } : null;
    c.portWrite(0, 0x2F); c.portWrite(1, M[1]);
    const regs = { d: 0 };
    for (const k of ['a', 'x', 'y', 'c']) if (r && r[k] !== undefined) regs[k] = r[k];
    if (outer) regs.sp = (outer.sp - 8) & 0xFF;
    start = c.cycles;
    let out;
    try {
      c.call(address, regs, { maxSteps: 200000 });
      counts.sound = (counts.sound || 0) + c.cycles - start;
      out = { a: c.a, x: c.x, y: c.y };
    } finally {
      running--;
      if (io.within) io.within(null);
      if (outer) { c.pc = outer.pc; c.sp = outer.sp; c.a = outer.a; c.x = outer.x; c.y = outer.y; c.p = outer.p; start = outer.start; }
    }
    return out;
  };
  // start_tune ($E000): the tune or effect A starts, from the main program.
  P.start_tune = r => run(0xE000, r, P.N);
  // music_play ($E003): the tune's frame, once a frame from game_frame_band.
  P.music_play = r => run(0xE003, r, P.NI);
};
})(typeof window !== 'undefined' ? window : globalThis);
