// ATF's port: P, the game's routines on the game's memory. Each group of routines is a file of its
// own that adds its functions to P (ATGroups); this makes P and installs them.
//
// The conventions every routine keeps:
// - P.M is the 64 KB the Z80 sees, read and written at the game's addresses, self-modified
//   operands included.
// - P.io is the machine around the processor: in(port) (the keyboard, the Kempston joystick on
//   port $1F) and out(port, v) (the border, the beeper's EAR bit), irqByte(a), store(a, v),
//   readR() (the refresh register, which the game reads for its random numbers).
// - A routine is P.<its listing label>(r): r holds the registers it is entered with, and it
//   returns the registers its callers read. The registers are a, f, b, c, d, e, h, l, ix, iy and
//   af_, bc_, de_, hl_; a pair may also be given and read as bc, de or hl, and a flag as zf, cf,
//   sf or pf, a boolean. That is the tests' stand-in's form (port/test/standin.js), so the game's
//   own code can stand in for any routine not yet written (in the tests only), and a routine of
//   one group calls another's as P.x. A place entered from elsewhere that is not a label is a
//   function of its own, named by its routine and its address.
// - A routine that waits (a HALT, a loop polling the frame counter the interrupt counts up, or the
//   keys), or calls one that does, is a generator: it yields where time passes, as
//   kit/spectrum/lockstep.js describes ({ halt: true } after a HALT, a bare yield for each turn of
//   a polling loop, { cp: a } at a checkpoint of the main loop, { tstates: n } for a delay loop's
//   time), and is called with yield*. P.GEN lists them.
// - The main program is P.program (g-main.js). Holding CAPS SHIFT, SPACE and the ten digits for 24
//   frames restarts it from $8000, out of the interrupt: the interrupt throws P.RESTART there, and
//   the program catches it.
// - A byte the interrupt writes and the main program reads is read through P.irqByte(a): on the
//   page that is M[a]; in the lockstep it is what the game's code read there.
(function (root) {
'use strict';
const G = root.ATGroups = root.ATGroups || {};
const RESTART = { restart: true, toString: () => 'the hidden restart' };

function makePort(M, io, opts = {}) {
  const P = { M, GEN: new Set(), CODE: {}, RESTART };
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  // counts of the work inside routines whose length varies, for the page's pacing
  // (scripts/fit-cost.js, page/runtime.js); the interrupt counts into P.NI
  P.N = {};
  P.NI = {};
  P.count = (k, n = 1) => { const t = P.inIrq ? P.NI : P.N; t[k] = (t[k] || 0) + n; };
  P.irqByte = a => (IO.irqByte ? IO.irqByte(a) : M[a]);
  P.store = (a, v) => { if (IO.store) IO.store(a, v & 255); else M[a] = v & 255; };
  P.readR = () => (IO.readR ? IO.readR() : 0) & 255;
  P.w = a => M[a] | M[(a + 1) & 0xFFFF] << 8;
  P.setw = (a, v) => { M[a] = v & 255; M[(a + 1) & 0xFFFF] = (v >> 8) & 255; };
  // name a routine: its address, its function; a generator is listed in GEN
  P.def = (a, name, f) => {
    P[name] = f;
    P.CODE[a] = name;
    if (f.constructor.name === 'GeneratorFunction') P.GEN.add(name);
    return f;
  };
  P.jump = (a, r) => {
    const name = P.CODE[a];
    if (name && P.GEN.has(name)) throw new Error('P.jump: $' + a.toString(16) + ' waits; jumpGen it');
    if (name && P[name]) return P[name](r || {});
    if (P.at) return P.at(a, r || {});
    throw new Error('the port has no routine at $' + a.toString(16));
  };
  P.jumpGen = function* (a, r) {
    const name = P.CODE[a];
    if (name && P.GEN.has(name)) return yield* P[name](r || {});
    return P.jump(a, r);
  };
  const only = opts.only || null;
  for (const name of Object.keys(G)) if (!only || only.includes(name)) G[name](P);
  if (opts.standIn) opts.standIn(P);
  return P;
}
root.ATPort = { makePort, RESTART };
})(typeof window !== 'undefined' ? window : globalThis);
