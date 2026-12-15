'use strict';
// The game's own code standing in for the routines the port has not written yet, in the tests only
// (kit/spectrum/lockstep.js's standIn, made for this game): the kit's Z80 on P.M through P.io, and
// every routine the port has written, but those that wait, run as the port's when the game's code
// reaches its entry (by a CALL, a JP or running on into it), with a RET after. A routine that waits
// cannot stand in: nothing moves while it runs.
//
// The game's side of a check has no port at all, and its stand-ins run the ROM's own code from the
// ROM in P.M (P.romOK); on the port's side a call into the ROM runs the port's pieces of it
// (src/rom.js), and any other address in the ROM stops the stand-in.
//
// The registers a routine is given and gives back (core.js): a, f, b, c, d, e, h, l, ix, iy, the
// pairs bc, de and hl, and the flags zf, cf, sf and pf as booleans. A stand-in takes either form
// of each pair and gives both; a port's routine returns what its callers read, and the flags it
// gives as zf, cf, sf, pf (or in f) go into F.
const fs = require('fs'), path = require('path');
const lib = require('./lib.js');
const { CPU } = require(path.join(lib.ROOT, 'kit/spectrum/z80.js'));

// The listing's code labels: byName (name -> address) and byAddress.
let LABELS = null;
function labels() {
  if (LABELS) return LABELS;
  LABELS = { byName: new Map(), byAddress: new Map() };
  for (const r of JSON.parse(fs.readFileSync(path.join(lib.GAME, 'listing.json'), 'utf8')).records) {
    if (r.t === 'code' && r.l) { LABELS.byName.set(r.l, r.a); LABELS.byAddress.set(r.a, r.l); }
  }
  return LABELS;
}

const S = 0x80, Z = 0x40, PV = 0x04, C = 0x01;
const R8 = ['a', 'f', 'b', 'c', 'd', 'e', 'h', 'l'], R16 = ['ix', 'iy', 'af_', 'bc_', 'de_', 'hl_'];
// A register object from the processor.
function regsOf(cpu) {
  const r = {};
  for (const k of R8) r[k] = cpu[k] & 255;
  for (const k of R16) r[k] = cpu[k] & 0xFFFF;
  r.bc = r.b << 8 | r.c; r.de = r.d << 8 | r.e; r.hl = r.h << 8 | r.l;
  r.zf = !!(r.f & Z); r.cf = !!(r.f & C); r.sf = !!(r.f & S); r.pf = !!(r.f & PV);
  return r;
}
// Set the processor's registers from what a routine gives: the pairs, then the bytes, then the flags.
function setRegs(cpu, r) {
  for (const [p, hi, lo] of [['bc', 'b', 'c'], ['de', 'd', 'e'], ['hl', 'h', 'l']]) {
    if (r[p] !== undefined) { cpu[hi] = (r[p] >> 8) & 255; cpu[lo] = r[p] & 255; }
  }
  for (const k of R8) if (r[k] !== undefined) cpu[k] = r[k] & 255;
  for (const k of R16) if (r[k] !== undefined) cpu[k] = r[k] & 0xFFFF;
  let f = cpu.f;
  for (const [k, bit] of [['zf', Z], ['cf', C], ['sf', S], ['pf', PV]]) if (r[k] !== undefined) f = r[k] ? f | bit : f & ~bit;
  cpu.f = f;
}

class StandInCPU extends CPU {
  constructor(P) { super(P.M, { io: { in: p => P.io.in(p), out: (p, v, cpu) => P.io.out(p, v, cpu) } }); this.P = P; }
  wr(a, v) { const n = this.resolve(a); this.tstates += 3; if (n >= 0x4000) this.m[n] = v & 0xFF; }
}

// Fill P with stand-ins for every label the port has not written.
function install(P) {
  const L = labels();
  const ported = new Set([...L.byName.keys()].filter(k => typeof P[k] === 'function'));
  for (const k of ported) {
    const gen = P[k].constructor.name === 'GeneratorFunction';
    if (gen !== P.GEN.has(k)) throw new Error(k + (gen ? ' is a generator that GEN leaves out' : ' is in GEN but is not a generator'));
  }
  const low = new Map();
  for (const [a, k] of Object.entries(P.CODE)) if (typeof P[k] === 'function') low.set(+a, k);
  let cpu = null, depth = 0;
  P.standIns = new Set();
  P.standInsUsed = new Set();
  const call = (label, a) => function (r) {
    P.standInsUsed.add(label);
    if (!cpu) cpu = new StandInCPU(P);
    const saved = depth ? Object.assign(regsOf(cpu), { sp: cpu.sp, pc: cpu.pc }) : null;
    const sp0 = depth ? (cpu.sp - 2) & 0xFFFF : P.io.sp;
    if (sp0 === undefined) throw new Error('standIn ' + label + ': no stack pointer (P.io.sp)');
    if (r) setRegs(cpu, r);
    cpu.sp = sp0; cpu.halted = 0; cpu.ei = 0;
    // a routine whose text follows the CALL (r.text) returns past the text: it ends when its
    // return address is popped, and gives the address it returned to as after
    const inline = r && r.text !== undefined;
    let end = 0;
    if (inline) { end = r.text; while (P.M[end] !== 0x5E) end = (end + 1) & 0xFFFF; end = (end + 1) & 0xFFFF; }
    cpu.push(inline ? r.text : 0);
    cpu.pc = a;
    depth++;
    try {
      for (let n = 0; cpu.pc !== end || cpu.sp !== sp0; n++) {
        if (n > 2e7) throw new Error('standIn ' + label + ': no return in 20,000,000 instructions');
        const k = cpu.pc !== a || n ? low.get(cpu.pc) : undefined;
        if (k !== undefined) {
          if (P.GEN.has(k)) throw new Error('standIn ' + label + ' reached ' + k + ', which waits');
          const rr = regsOf(cpu);
          // a routine whose text follows the CALL: the return address is the text's
          if (P.INLINE && P.INLINE.has(k)) rr.text = cpu.m[cpu.sp] | cpu.m[(cpu.sp + 1) & 0xFFFF] << 8;
          const out = P[k](rr) || {};
          setRegs(cpu, out);
          cpu.pc = cpu.pop();
          if (out.after !== undefined) cpu.pc = out.after;
          continue;
        }
        if (cpu.pc < 0x4000 && !P.romOK) throw new Error('standIn ' + label + ' reached the ROM at $' + cpu.pc.toString(16));
                cpu.step();
        if (cpu.halted) throw new Error('standIn ' + label + ' halted at $' + cpu.pc.toString(16));
      }
    } finally { depth--; }
    const out = regsOf(cpu);
    if (inline) out.after = cpu.pc;
    if (saved) { setRegs(cpu, saved); cpu.sp = saved.sp; cpu.pc = saved.pc; }
    // a port's generator calls its routines with yield*: a stand-in is iterable too, ending at once
    Object.defineProperty(out, Symbol.iterator, { value: function* () { return out; } });
    return out;
  };
  for (const [label, a] of L.byName) {
    if (ported.has(label)) continue;
    P.standIns.add(label);
    P[label] = call(label, a);
  }
  // an entry that is not a label: P.at(address) stands in for it
  P.at = (a, r) => call('$' + a.toString(16), a)(r);
  return P;
}

module.exports = { labels, install, regsOf, setRegs };
