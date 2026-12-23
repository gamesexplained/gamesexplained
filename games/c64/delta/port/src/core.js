// Delta's port: P, the game's routines on the game's memory. Each group of routines is a file of its
// own that adds its functions to P (DeltaGroups); this makes P and installs them.
//
// The conventions every routine keeps:
// - P.M is the game's 64 KB, read and written at the game's addresses, self-modified operands
//   included. The variables have names in vars.js (DeltaVars); an address written out is one the
//   listing describes. $D000-$DFFF in P.M is the RAM under the chips, where the hazard rows keep
//   their tables; the chips are reached through P.io (kit/c64/lockstep.js lists its functions).
// - A routine is P.<its listing label>, a function of what the game hands it in registers (x, y, a)
//   that returns what its caller reads from them. The game goes from one step of a frame to the next
//   with a JMP; here the step returns the next one's call.
// - The enemies, shots, bombs and bullets, for which the game has a copy of its code each, share one
//   function that takes the number: enemy_move(1-7), move_enemy_shot(0-5), move_enemy_bomb(0-1),
//   bullet_move(0-6).
// - The whole game runs in the raster interrupt, one band of the screen after another
//   (irq_handler, g-bands.js). The main program only plays the sound, once a frame (P.main).
// - A routine whose writes to the video chip have to land on their line counts its own cycles with
//   P.tick as it goes (TIMED); the page charges every other one its measured time as it is called.
// - A byte the interrupt writes and the main program reads (IRQ_BYTES) is read there through
//   P.irqByte, and written through P.store.
(function (root) {
'use strict';
const G = root.DeltaGroups = root.DeltaGroups || {};
const GEN = new Set(['main']);
// the sound: requests the game makes, and what it looks at to choose the drone
const IRQ_BYTES = [0x117D, 0x0FFD, 0x0400, 0x0401, 0x0402, 0x07C0, 0x07C1, 0x07C5, 0x07C6, 0x07C7, 0x07C8, 0x07C9];
for (let x = 1; x < 8; x++) IRQ_BYTES.push(0x1070 + x, 0x1240 + x);
// where the main program stops: the raster has come to line $E4 ($17D0), and has gone past 255 ($17DA)
const CHECKPOINTS = [0x17D0, 0x17DA];
function makePort(M, io) {
  const P = { M, GEN, IRQ_BYTES, CHECKPOINTS, TIMED: new Set() };
  // P.io is one object for good, so that a routine may keep it: giving P a new set of chips (the
  // lockstep does) replaces its members
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  P.irqByte = a => (IO.irqByte ? IO.irqByte(a) : M[a]);
  P.store = (a, v) => { if (IO.store) IO.store(a, v & 255); else M[a] = v & 255; };
  P.cli = () => { if (IO.cli) IO.cli(); };
  // n cycles of the processor's time, in an interrupt handler: the page's clock moves on by them,
  // so that each write to a chip falls where the game's does. The lockstep has no use for them.
  P.tick = n => { if (IO.tick) IO.tick(n); };
  // a byte the video chip reads as soon as it is written, a sprite's pointer: the page notes when
  P.show = (a, v) => { if (IO.show) IO.show(a, v); M[a] = v; };
  P.timed = o => { for (const k of Object.keys(o)) { P[k] = o[k]; P.TIMED.add(k); } };
  P.rd = a => (a >= 0xD000 && a < 0xE000 ? IO.read(a) : M[a]);
  // a 16-bit pointer kept in two bytes, low first
  P.word = a => M[a] | M[a + 1] << 8;
  P.setWord = (a, v) => { M[a] = v & 255; M[a + 1] = (v >> 8) & 255; };
  P.fill = (a, b, v) => { for (; a <= b; a++) M[a] = v; };
  P.swap = (a, b) => { const v = M[a]; M[a] = M[b]; M[b] = v; };
  for (const name of Object.keys(G)) G[name](P);
  return P;
}
root.DeltaPort = { makePort, GEN, IRQ_BYTES, CHECKPOINTS };
})(typeof window !== 'undefined' ? window : globalThis);
