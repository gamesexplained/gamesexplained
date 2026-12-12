// Knight Lore's port: P, the game's routines on the game's memory. Each group of routines is a file
// of its own that adds its functions to P (KLGroups); this makes P and installs them.
//
// The conventions every routine keeps:
// - P.M is the 64 KB the Z80 sees, read and written at the game's addresses, the operands the game
//   rewrites in its own code included. A write below $4000, which the game makes through a pointer
//   that can be 0, is lost, as on the machine (P.wr).
// - P.io is the machine around the processor: in(port) (the keyboard, the Kempston joystick) and
//   out(port, v, t) (the border and the beeper, with t the port's own count of T-states, P.T, for
//   the routines whose time the port keeps to the cycle), readR() (the refresh register, at each
//   LD A,R) and readAt(a) (the byte the random number at the end of a pass takes from anywhere in
//   memory, the ROM and the stack included).
// - A routine is P.<its listing label>(r): r holds the registers it is entered with, and it
//   returns the registers its callers read. The registers are a, f, b, c, d, e, h, l, ix, iy; a pair
//   may also be given and read as bc, de or hl, and a flag as zf or cf, a boolean. That is the
//   tests' stand-in's form (port/test/standin.js), so the game's own code can stand in for any
//   routine not yet written (in the tests only).
// - The game never takes an interrupt and never halts: it runs flat out, and its pace is its own
//   code's. A routine that polls the keys until one is pressed or let go, or calls one that does,
//   is a generator: it yields where time passes, as kit/spectrum/lockstep.js describes (a bare
//   yield for each turn of a polling loop, { cp: a } at a checkpoint, { tstates: n } for time the
//   port counts itself), and is called with yield*. P.GEN lists them.
// - The game leaves a routine by its stack in four ways, which the port throws and its main
//   program (g-main.js) catches: P.NEXT, back to the object loop for the next object (a routine
//   that drops its own return address); P.ROOM, into the room loop ($AFBA), when Sabreman walks
//   out of a room; P.OVER, to the game over ($BA22); and P.WON, to the end of the quest ($BAAB).
// - P.jump(a, r) runs the routine at a, for the game's jumps through a table: P.CODE names each
//   routine's address.
(function (root) {
'use strict';
const G = root.KLGroups = root.KLGroups || {};
const PAIRS = [['bc', 'b', 'c'], ['de', 'd', 'e'], ['hl', 'h', 'l']];
const signal = name => ({ signal: name, toString: () => 'the game jumped: ' + name });
const NEXT = signal('next object'), ROOM = signal('room loop'), OVER = signal('game over'), WON = signal('quest won');

function makePort(M, io, opts = {}) {
  const P = { M, GEN: new Set(), CODE: {}, NEXT, ROOM, OVER, WON };
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  // counts of the work inside routines whose length varies, for the page's pacing
  // (scripts/fit-cost.js, page/runtime.js)
  P.N = {};
  P.count = (k, n = 1) => { P.N[k] = (P.N[k] || 0) + n; };
  // the T-states of the routines the port times to the cycle (the sounds, the delay), counted on
  P.T = 0;
  P.w = a => M[a & 0xFFFF] | M[(a + 1) & 0xFFFF] << 8;
  P.setw = (a, v) => { P.wr(a, v & 255); P.wr(a + 1, (v >> 8) & 255); };
  P.wr = (a, v) => { a &= 0xFFFF; if (a >= 0x4000) M[a] = v & 255; };
  P.readR = () => (IO.readR ? IO.readR() : 0) & 255;
  P.readAt = a => (IO.readAt ? IO.readAt(a) : M[a & 0xFFFF]);
  P.keys = row => (~IO.in((row << 8) | 0xFE)) & 0x1F;
  // name a routine: its address, its function; a generator is listed in GEN
  // Each routine is given its registers both as pairs and as bytes (bc and b, c; de and d, e;
  // hl and h, l), whichever form its caller gave.
  const norm = r => {
    r = r || {};
    for (const [p, hi, lo] of PAIRS) {
      if (r[p] !== undefined) { if (r[hi] === undefined) r[hi] = (r[p] >> 8) & 255; if (r[lo] === undefined) r[lo] = r[p] & 255; }
      else if (r[hi] !== undefined || r[lo] !== undefined) r[p] = ((r[hi] & 255) << 8) | (r[lo] & 255);
    }
    return r;
  };
  P.def = (a, name, f0) => {
    const gen = f0.constructor.name === 'GeneratorFunction';
    const f = gen ? function* (r) { return yield* f0(norm(r)); } : r => f0(norm(r));
    P[name] = f;
    P.CODE[a] = name;
    if (gen) P.GEN.add(name);
    return f;
  };
  P.jump = (a, r) => {
    const name = P.CODE[a];
    if (name && P.GEN.has(name)) throw new Error('P.jump: $' + a.toString(16) + ' waits');
    if (name && P[name]) return P[name](r || {});
    if (P.at) return P.at(a, r || {});
    throw new Error('the port has no routine at $' + a.toString(16));
  };
  const only = opts.only || null;
  for (const name of Object.keys(G)) if (!only || only.includes(name)) G[name](P);
  if (opts.standIn) opts.standIn(P);
  return P;
}
root.KLPort = { makePort, NEXT, ROOM, OVER, WON };
})(typeof window !== 'undefined' ? window : globalThis);
