// Carrier Command's port: P, the game's routines on the game's memory. Each group of routines is a
// file of its own that adds its functions to P (CCGroups); this makes P and installs them.
//
// The conventions every routine keeps:
// - P.M is the 64 KB the Z80 sees, read and written at the game's addresses, self-modified
//   operands included. On the 128 the top 16 KB is the bank paged in: P.mem (a Banks128 from
//   kit/spectrum/machine.js) keeps the other banks, and a write to $7FFD through P.io.out pages one
//   in, so that P.M is always what the processor would see.
// - P.io is the machine around the processor: in(port) (the keyboard, the joysticks, the mouse),
//   out(port, v) (the border, the paging, the AY's registers), and irqByte(a), store(a, v).
// - A routine is P.<its listing label>(r): r holds the registers it is entered with, and it
//   returns the registers its callers read. The registers are a, f, b, c, d, e, h, l, ix, iy and
//   af_, bc_, de_, hl_; a pair may also be given and read as bc, de or hl, and a flag as zf, cf,
//   sf or pf, a boolean. That is the tests' stand-in's form (port/test/standin.js), so the game's
//   own code can stand in for any routine not yet written (in the tests only).
// - Code in a bank other than 0 has its bank in its name's place in P.CODE: P.CODE['3:C000'].
//   P.far(bank, a, r) is the game's far call ($8A02): it records the bank at $B8F1, pages it in,
//   runs the routine and pages back the bank that was in before.
// - A routine that waits (a loop polling a byte the interrupt writes, or the keys), or calls one
//   that does, is a generator: it yields where time passes, as kit/spectrum/lockstep.js describes,
//   and is called with yield*. P.GEN lists them.
// - The main program is P.program (c-main.js).
// - A byte the interrupt writes and the main program reads is read through P.irqByte(a): on the
//   page that is M[a]; in the lockstep it is what the game's code read there.
(function (root) {
'use strict';
const G = root.CCGroups = root.CCGroups || {};
const RESET = { reset: true, toString: () => 'the machine reset' };
const key = (bank, a) => (a >= 0xC000 ? bank + ':' : '') + a.toString(16).toUpperCase().padStart(4, '0');

function makePort(M, io, opts = {}) {
  const P = { M, GEN: new Set(), CODE: {}, RESET, key };
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  // counts of the work inside routines, for the page's pacing (scripts/fit-cost.js): span, the
  // bytes a polygon's rows fill between their ends (fill_span); dot, the steps of a line (line);
  // chr, the characters bank 4's text drawing draws
  P.N = { span: 0, dot: 0, chr: 0 };
  // The plug-in points: the places in the routines where the page's Fast CPU (site/lib/fast-cpu.js)
  // passes in a value or skips a job, each marked "plug-in point" where it is used. These are the
  // game's own: with nothing plugged in, each gives the value the game's code gives, so the
  // lockstep holds the port and its plug-in points together. Fast CPU replaces them.
  //   step(key, v)   a move's step: what of it this loop takes (all of it)
  //   once(key)      whether a job whose effect adds up with each call runs this time (always)
  //   take(act)      whether the action a key asks for is taken (always)
  //   read()         the controls have been read again
  //   parts()        the loops a step is shared over (1)
  //   wait()         whether the frame limiter's wait holds the loop (it does)
  P.plug = {
    step: (key, v) => v, once: key => true, take: act => true, read: () => {}, parts: () => 1, wait: () => true,
  };
  // Under Fast CPU the world's turn (objects_turn) runs on a step's first loop and sees every
  // thing where the step before left it, as on the 128. Each thing's move in the turn is kept here
  // and given in shares, the first at once and the rest on the step's other loops (glide); fresh
  // holds the things made anew in the turn, which do not glide. With nothing plugged in (parts() is
  // 1) nothing is kept.
  P.shares = { moves: [], fresh: new Set() };
  P.irqByte = a => (IO.irqByte ? IO.irqByte(a) : M[a]);
  P.store = (a, v) => { if (IO.store) IO.store(a, v); else M[a] = v & 255; };
  P.readR = () => (IO.readR ? IO.readR() : 0);
  P.w = a => M[a] | M[(a + 1) & 0xFFFF] << 8;
  P.setw = (a, v) => { M[a] = v & 255; M[(a + 1) & 0xFFFF] = (v >> 8) & 255; };
  // the bank paged in at $C000
  P.paged = () => (P.mem ? P.mem.paged : 0);
  // name a routine: its address (in bank, for $C000 up), its function; a generator is listed in GEN
  P.def = (a, name, f, bank = 0) => {
    if (P[name] && Object.values(P.CODE).includes(name)) throw new Error('P.def: ' + name + ' is named twice');
    P[name] = f;
    P.CODE[key(bank, a)] = name;
    if (f.constructor.name === 'GeneratorFunction') P.GEN.add(name);
    return f;
  };
  // the routine at a in the bank paged in now
  P.nameAt = a => P.CODE[key(P.paged(), a)];
  // registers given as a pair are given as its halves too, and halves as the pair, so a routine
  // reads whichever form it was written for (P.pairs)
  const pairs = P.pairs = r => {
    r = r || {};
    for (const [p, hi, lo] of [['bc', 'b', 'c'], ['de', 'd', 'e'], ['hl', 'h', 'l']]) {
      if (r[p] === undefined && r[hi] !== undefined && r[lo] !== undefined) r[p] = (r[hi] & 255) << 8 | (r[lo] & 255);
      else if (r[p] !== undefined && r[hi] === undefined && r[lo] === undefined) { r[hi] = (r[p] >> 8) & 255; r[lo] = r[p] & 255; }
    }
    return r;
  };
  P.jump = (a, r) => {
    const name = P.nameAt(a);
    if (name && P.GEN.has(name)) throw new Error('P.jump: $' + a.toString(16) + ' waits; jumpGen it');
    if (name && P[name]) return P[name](pairs(r));
    if (P.at) return P.at(a, r || {});
    throw new Error('the port has no routine at ' + key(P.paged(), a));
  };
  P.jumpGen = function* (a, r) {
    const name = P.nameAt(a);
    if (name && P.GEN.has(name)) return yield* P[name](pairs(r));
    return P.jump(a, r);
  };
  // the far call at $8A02: the bank recorded at $B8F1 and paged in with the 48K ROM, the routine
  // run, the bank before paged back; the routine's A, BC, DE, HL and flags come back
  P.page = n => { M[0xB8F1] = n; IO.out(0x7FFD, n | 0x10); };
  P.far = (bank, a, r) => {
    const old = M[0xB8F1];
    P.page(bank);
    const out = P.jump(a, r);
    P.page(old);
    return out;
  };
  P.farGen = function* (bank, a, r) {
    const old = M[0xB8F1];
    P.page(bank);
    const out = yield* P.jumpGen(a, r);
    P.page(old);
    return out;
  };
  const only = opts.only || null;
  for (const name of Object.keys(G)) if (!only || only.includes(name)) G[name](P);
  if (opts.standIn) opts.standIn(P);
  return P;
}
root.CCPort = { makePort, RESET, key };
})(typeof window !== 'undefined' ? window : globalThis);
