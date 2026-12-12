// Sabre Wulf's port: P, the game's routines on the game's memory. Each group of routines is a file
// of its own that adds its functions to P (SWGroups); this makes P and installs them.
//
// The conventions every routine keeps:
// - P.M is the 64 KB the Z80 sees, read and written at the game's addresses, self-modified operands
//   included (the visited-room bit at $9D3F, the blitters' jumps at $BA13 and $BA92, the digits at
//   $AAD3, $B783 and $B79C). Below $4000 it holds what the game reads of the ROM: the font, and on the
//   page the bytes the scattering of objects and the death noise read (page/runtime.js).
// - P.io is the machine around the processor: in(port) (the keyboard and the Kempston joystick),
//   out(port, v, t) (the border and the beeper, t the T-state of the write as P.T counts it),
//   irqByte(a) (FRAMES, which the interrupt counts), readR() (the refresh register), and, on the
//   page, di() and ei(), told when the game turns the interrupts off and on.
// - A routine is P.<its listing label>(r): r holds the registers it is entered with, and it
//   returns the registers its callers read: a, f, b, c, d, e, h, l, ix, the pairs bc, de, hl, and
//   the flags as cf, zf, sf, booleans. That is the tests' stand-in's form (port/test/standin.js),
//   so the game's own code can stand in for a routine in the tests. A place entered from elsewhere
//   that is not a label (a jump into the middle of a routine) is a function of its own, named by its
//   routine and its address.
// - A routine that waits (for a key, for FRAMES to change, or in a delay loop counted in
//   T-states), or calls one that does, is a generator: it yields where time passes, as
//   kit/spectrum/lockstep.js describes ({ cp: a } at a checkpoint of the main loop, { tstates: n }
//   for a turn of a loop that takes n T-states), and is called with yield*. P.GEN lists them. The
//   game never halts.
// - The sounds count their T-states into P.T as the game's loops take them (g-sound.js), with each
//   edge of the beeper given to P.io.out at its T-state.
// - The game over goes back to the menu by a jump from deep inside Sabre Man's turn ($AAB9, JP
//   $998F), and the end screen leaves its caller the same way: the port throws P.MENU there, and the
//   main program (g-main.js) catches it and goes on at $998F, as the game does with its stack reset.
(function (root) {
'use strict';
const G = root.SWGroups = root.SWGroups || {};
const MENU = { menu: true, toString: () => 'back to the menu ($998F)' };

function makePort(M, io, opts = {}) {
  const P = { M, GEN: new Set(), CODE: {}, MENU };
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  // counts of the work inside routines whose length varies, for the page's pacing
  // (scripts/fit-cost.js, page/runtime.js)
  P.N = {};
  P.count = (k, n = 1) => { P.N[k] = (P.N[k] || 0) + n; };
  // the T-states the sounds have taken (g-sound.js)
  P.T = 0;
  P.irqByte = a => (IO.irqByte ? IO.irqByte(a) : M[a]);
  P.frames = () => P.irqByte(0x5C78);
  P.readR = () => (IO.readR ? IO.readR() : 0) & 255;
  P.in = port => IO.in(port & 0xFFFF) & 255;
  P.out = (port, v) => IO.out(port & 0xFFFF, v & 255, P.T);
  P.di = () => { if (IO.di) IO.di(); };
  P.ei = () => { if (IO.ei) IO.ei(); };
  P.w = a => M[a & 0xFFFF] | M[(a + 1) & 0xFFFF] << 8;
  P.setw = (a, v) => { M[a & 0xFFFF] = v & 255; M[(a + 1) & 0xFFFF] = (v >> 8) & 255; };
  // a write of the program's: the ROM below $4000 keeps its bytes, as on the machine
  P.poke = (a, v) => { a &= 0xFFFF; if (a >= 0x4000) M[a] = v & 255; };
  P.sb = v => ((v & 255) << 24) >> 24;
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
  // call a routine that may wait: the generators with yield*, the rest at once
  P.run = function* (name, r) {
    if (P.GEN.has(name)) return yield* P[name](r || {});
    return P[name](r || {});
  };
  const only = opts.only || null;
  for (const name of Object.keys(G)) if (!only || only.includes(name)) G[name](P);
  if (opts.standIn) opts.standIn(P);
  return P;
}
root.SWPort = { makePort, MENU };
})(typeof window !== 'undefined' ? window : globalThis);
