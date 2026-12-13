'use strict';
// The game's own routine standing in for a routine the port has not written yet (development only):
// kit/spectrum/lockstep.js's standIn, with one more way out, the jump to the main loop at $691A
// after the stack is reset, which the port throws as TGE.RESTART.
const path = require('path');
const ROOT = path.resolve(__dirname, '../../../../..');
const { CPU } = require(path.join(ROOT, 'kit/spectrum/z80.js'));
const REGS = ['a', 'f', 'b', 'c', 'd', 'e', 'h', 'l', 'ix', 'iy', 'af_', 'bc_', 'de_', 'hl_'];
const cpus = new WeakMap();
function standIn(P, address, opts = {}) {
  return function (r) {
    let cpu = cpus.get(P);
    if (!cpu) {
      cpu = new CPU(P.M, { io: { in: p => P.io.in(p), out: (p, v) => P.io.out(p, v) } });
      cpus.set(P, cpu);
    }
    r = r || {};
    const regs = {};
    for (const k of REGS) if (r[k] !== undefined) regs[k] = r[k];
    cpu.setRegs(regs);
    const sp = P.io.sp & 0xFFFF;
    cpu.sp = sp; cpu.halted = 0; cpu.ei = 0;
    cpu.push(0);
    cpu.pc = address;
    for (let n = 0; cpu.pc !== 0 || cpu.sp !== sp; n++) {
      if (n > (opts.maxSteps || 5e6)) throw new Error('standIn $' + address.toString(16) + ' ran too long');
      if (cpu.pc === 0x691A) throw globalThis.TGE.RESTART;
      if (cpu.pc < 0x4000) throw new Error('standIn $' + address.toString(16) + ' reached the ROM at $' + cpu.pc.toString(16));
      cpu.step();
    }
    const out = {};
    for (const k of REGS) out[k] = cpu[k];
    return out;
  };
}
module.exports = { standIn };
