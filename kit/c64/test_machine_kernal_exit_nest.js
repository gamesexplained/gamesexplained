'use strict';
// A handler that lets interrupts in (CLI) and leaves through the KERNAL's exit can be interrupted
// as it stands at that exit. The second interrupt then returns to the exit's own address, and the
// machine has to run the exit again rather than fetch from the KERNAL ROM it does not hold.
// The program waits at $1000; the handler at $1100 acknowledges, sets the next raster line, allows
// interrupts and jumps to the exit, for sixteen lines running in each frame, so that with a longer
// and longer handler the next interrupt comes due at every point of it, its exit among them.
const { Machine } = require('./machine.js');
let bad = 0;
const check = (ok, what) => { console.log((ok ? 'PASS  ' : 'FAIL  ') + what); if (!ok) bad++; };
for (const exit of [0xFEBC, 0xEA81]) {
  let atExit = 0, most = 0, error = null;
  for (let pad = 0; pad < 70 && !error; pad++) {
    const ram = new Uint8Array(65536);
    ram.set([0xEE, 0x00, 0x20, 0x4C, 0x00, 0x10], 0x1000);          // inc $2000 / jmp $1000
    const nops = new Array(pad).fill(0xEA);
    // lda #1 / sta $D019 / ldx $2002 / inx / cpx #$30 / bcc +2 / ldx #$20 / stx $2002 / stx $D012 / inc $2001 / cli
    ram.set([0xA9, 0x01, 0x8D, 0x19, 0xD0, 0xAE, 0x02, 0x20, 0xE8, 0xE0, 0x30, 0x90, 0x02, 0xA2, 0x20,
      0x8E, 0x02, 0x20, 0x8E, 0x12, 0xD0, 0xEE, 0x01, 0x20, 0x58, ...nops, 0x4C, exit & 255, exit >> 8], 0x1100);
    ram[0x2002] = 0x20;
    ram[0x0314] = 0x00; ram[0x0315] = 0x11;
    const m = new Machine({ ram, pc: 0x1000, port: { dir: 0x2F, data: 0x36 } });
    m.cpu.i = 0;
    m.cpu.io.write(0xD011, 0x00, m.cpu); m.cpu.io.write(0xD012, 0x20, m.cpu); m.cpu.io.write(0xD01A, 0x01, m.cpu);
    m.onInterrupt = q => { if (q.cpu.pc === exit) atExit++; most = Math.max(most, q.depth + 1); };
    try { m.runFrames(3); } catch (e) { error = e; }
    if (!error && ram[0x2001] === 0) error = new Error('the handler never ran');
  }
  check(!error, `interrupts at $${exit.toString(16)}: ${error ? error.message : 'every one returned'}`);
  check(atExit > 0 && most > 1, `${atExit} interrupts came as another stood at the exit, up to ${most} deep`);
}
process.exit(bad ? 1 : 0);
