// Skool Daze's port: P, the game's routines on the game's memory. Each group of routines is a file
// of its own that adds its functions to P (SDGroups); this makes P and installs them.
//
// The conventions every routine keeps:
// - P.M is the 64 KB the Z80 sees, read and written at the game's addresses: the screen, the
//   characters' buffers in pages $98-$AC, the command lists, the self-modified operands.
// - P.io is the machine around the processor: in(port) (the keyboard and the Kempston joystick at
//   port $1F), out(port, v, T) (the border and the beeper, T the T-states P.T counts when the OUT
//   is made), irqByte(a) (a byte the ROM's interrupt writes: FRAMES $5C78, LAST_K $5C08, FLAGS
//   $5C3B), store(a, v) (the main program's write of such a byte) and readAt(a) (a byte the random
//   number routine reads anywhere in memory).
// - A routine is P.<its listing label>(r): r holds the registers it is entered with, and it
//   returns the registers its callers read. The registers are a, f, b, c, d, e, h, l, ix, iy and
//   af_, bc_, de_, hl_; a pair may also be given and read as bc, de or hl, and a flag as zf, cf,
//   sf or pf, a boolean. That is the tests' stand-in's form (port/test/standin.js), so the game's
//   own code can stand in for any routine not yet written (in the tests only), and a routine of
//   one group calls another's as P.x. A place entered from elsewhere that is not a label (a
//   table's entry into the middle of a routine) is a function of its own, named by its routine and
//   its address.
// - A routine that waits (a loop polling FRAMES or the keys), or calls one that does, is a
//   generator: it yields where time passes, as kit/spectrum/lockstep.js describes (a bare yield
//   for each turn of a polling loop, { cp: a } at a checkpoint of the main loop), and is called
//   with yield*. P.GEN lists them. The game never halts.
// - P.jump(a, r) runs the routine at a, for the game's jumps through an address it keeps (a
//   character's move routine, a command, a key's routine): P.CODE names each routine's address.
// - The sound effects play with the interrupts off; each counts its T-states in P.T and gives
//   each OUT to port $FE with the T-state it is made at.
// - A jump to a place that sets the stack afresh (game_over $6908, start_demo $6916, start_play
//   $691A, new_game $6921) leaves every routine on the way: the routine throws new P.Restart(a, r)
//   and the main program (g-main.js) catches it and goes on at a with the registers r.
(function (root) {
'use strict';
const G = root.SDGroups = root.SDGroups || {};
function Restart(a, r) { this.a = a; this.r = r || {}; }
Restart.prototype.toString = function () { return 'a jump to $' + this.a.toString(16) + ' with a new stack'; };

function makePort(M, io, opts = {}) {
  const P = { M, GEN: new Set(), CODE: {}, Restart };
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  // counts of the work inside routines whose length varies, for the page's pacing
  P.N = {};
  P.T = 0;
  P.irqByte = a => (IO.irqByte ? IO.irqByte(a) : M[a]);
  P.store = (a, v) => { if (IO.store) IO.store(a, v & 255); else M[a] = v & 255; };
  P.readAt = a => (IO.readAt ? IO.readAt(a & 0xFFFF) : M[a & 0xFFFF]);
  P.w = a => M[a & 0xFFFF] | M[(a + 1) & 0xFFFF] << 8;
  P.setw = (a, v) => { M[a & 0xFFFF] = v & 255; M[(a + 1) & 0xFFFF] = (v >> 8) & 255; };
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
root.SDPort = { makePort, Restart };
})(typeof window !== 'undefined' ? window : globalThis);
