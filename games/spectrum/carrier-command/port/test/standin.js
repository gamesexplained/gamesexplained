'use strict';
// The game's own code standing in for the routines the port has not written yet, in the tests only
// (kit/spectrum/lockstep.js's standIn, made for this game): the kit's Z80 on P.M through P.io, and
// every routine the port has written, but those that wait, run as the port's when the game's code
// reaches its entry in the bank paged in (by a CALL, a JP or running on into it), with a RET after.
// A routine that waits cannot stand in: nothing moves while it runs.
//
// The port calls a routine it has not written by its address, P.jump(a, r) (core.js), which lands
// here as P.at(a, r). The registers a routine is given and gives back (core.js): a, f, b, c, d, e,
// h, l, ix, iy, af_, bc_, de_, hl_, the pairs bc, de and hl, and the flags zf, cf, sf and pf as
// booleans. A stand-in takes either form of each pair and gives both; a port's routine returns what
// its callers read, and the flags it gives as zf, cf, sf, pf (or in f) go into F. With P.standInPCs
// a Set, each instruction run as the game's code is added to it as "address entry".
const path = require('path');
const lib = require('./lib.js');
const { CPU } = require(path.join(lib.ROOT, 'kit/spectrum/z80.js'));

const S = 0x80, Z = 0x40, PV = 0x04, C = 0x01;
const JUMPS = new Set(['dispatch']);
const READS_R = new Set(['A87C', '7:C00B']);
const R8 = ['a', 'f', 'b', 'c', 'd', 'e', 'h', 'l'], R16 = ['ix', 'iy', 'af_', 'bc_', 'de_', 'hl_'];
function regsOf(cpu) {
  const r = {};
  for (const k of R8) r[k] = cpu[k];
  for (const k of R16) r[k] = cpu[k];
  r.bc = cpu.b << 8 | cpu.c; r.de = cpu.d << 8 | cpu.e; r.hl = cpu.h << 8 | cpu.l;
  r.zf = !!(cpu.f & Z); r.cf = !!(cpu.f & C); r.sf = !!(cpu.f & S); r.pf = !!(cpu.f & PV);
  return r;
}
function setRegs(cpu, r) {
  // a routine that returns with the register sets exchanged (EXX) says so with swapped: the
  // values it gives are those after the exchange
  if (r.swapped) {
    for (const [p, hi, lo] of [['bc', 'b', 'c'], ['de', 'd', 'e'], ['hl', 'h', 'l']]) {
      const v = cpu[hi] << 8 | cpu[lo], alt = cpu[p + '_'];
      cpu[hi] = alt >> 8; cpu[lo] = alt & 255; cpu[p + '_'] = v;
    }
  }
  for (const [p, hi, lo] of [['bc', 'b', 'c'], ['de', 'd', 'e'], ['hl', 'h', 'l']]) {
    if (r[p] !== undefined) { cpu[hi] = (r[p] >> 8) & 255; cpu[lo] = r[p] & 255; }
  }
  for (const k of R8) if (r[k] !== undefined) cpu[k] = r[k] & 255;
  for (const k of R16) if (r[k] !== undefined) cpu[k] = r[k] & 0xFFFF;
  let f = cpu.f;
  for (const [k, bit] of [['zf', Z], ['cf', C], ['sf', S], ['pf', PV]]) if (r[k] !== undefined) f = r[k] ? f | bit : f & ~bit;
  cpu.f = f;
}

// The processor on P.M: writes below $4000 dropped, reads of the ROM as P.M holds it (the tests put
// the 48K ROM there).
class StandInCPU extends CPU {
  constructor(P) { super(P.M, { io: { in: p => P.io.in(p), out: (p, v, cpu) => P.io.out(p, v, cpu) } }); }
  wr(a, v) { const n = this.resolve(a); this.tstates += 3; if (n >= 0x4000) this.m[n] = v & 0xFF; }
}

// Fill P with P.at, the game's code at an address, for every routine the port has not written.
function install(P) {
  for (const k of Object.keys(P)) {
    if (typeof P[k] !== 'function' || !Object.values(P.CODE).includes(k)) continue;
    const gen = P[k].constructor.name === 'GeneratorFunction';
    if (gen !== P.GEN.has(k)) throw new Error(k + (gen ? ' is a generator that GEN leaves out' : ' is in GEN but is not a generator'));
  }
  let cpu = null, depth = 0;
  P.standInsUsed = new Set();
  const call = (a, r) => {
    const label = P.key(P.paged(), a);
    P.standInsUsed.add(label);
    if (!cpu) { cpu = new StandInCPU(P); cpu.P = P; }
    const saved = depth ? Object.assign(regsOf(cpu), { sp: cpu.sp, pc: cpu.pc }) : null;
    const sp0 = depth ? (cpu.sp - 2) & 0xFFFF : P.io.sp;
    if (sp0 === undefined) throw new Error('standIn ' + label + ': no stack pointer (P.io.sp)');
    if (r) setRegs(cpu, r);
    cpu.sp = sp0; cpu.halted = 0; cpu.ei = 0;
    cpu.push(0);
    cpu.pc = a;
    depth++;
    try {
      for (let n = 0; cpu.pc !== 0 || cpu.sp !== sp0; n++) {
        if (n > 2e7) throw new Error('standIn ' + label + ': no return in 20,000,000 instructions');
        let k = cpu.pc !== a || n ? P.nameAt(cpu.pc) : undefined;
        // A routine that ends in a jump (dispatch's JP (HL)) runs as the game's code here: the
        // routine it jumps to may take what its caller pushed (the handlers at $C6DA pop AF).
        if (JUMPS.has(k)) k = undefined;
        if (k !== undefined && P[k]) {
          if (P.GEN.has(k)) throw new Error('standIn ' + label + ' reached ' + k + ', which waits');
          const out = P[k](regsOf(cpu)) || {};
          setRegs(cpu, out);
          for (let d = out.drop || 0; d; d--) cpu.pop();
          cpu.pc = cpu.pop();
          continue;
        }
        if (cpu.pc < 0x4000) throw new Error('standIn ' + label + ' reached the ROM at $' + cpu.pc.toString(16));
        // the LD A,Rs the game's random numbers start from read what the port's would (P.io.readR)
        const r = P.io.readR && READS_R.has(P.key(P.paged(), cpu.pc));
        if (P.standInPCs) P.standInPCs.add(P.key(P.paged(), cpu.pc) + ' ' + label);
        cpu.step();
        if (r) cpu.a = P.io.readR() & 255;
        if (cpu.halted) throw new Error('standIn ' + label + ' halted at $' + cpu.pc.toString(16));
      }
    } finally { depth--; }
    const out = regsOf(cpu);
    if (saved) { setRegs(cpu, saved); cpu.sp = saved.sp; cpu.pc = saved.pc; }
    Object.defineProperty(out, Symbol.iterator, { value: function* () { return out; } });
    return out;
  };
  P.at = (a, r) => call(a & 0xFFFF, r);
  return P;
}

module.exports = { install, regsOf, setRegs, StandInCPU };
