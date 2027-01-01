// LED Storm's port: P, the game's routines on the game's memory. Each group of routines is a file of
// its own that adds its functions to P (LedStormGroups); this makes P and installs them. The names of
// the game's variables and tables are the listing's (LedStormNames, port/src/names.js).
//
// The conventions every routine keeps:
// - P.M is the game's 64 KB, read and written at the game's addresses, the operands its code changes
//   included. The chips are reached through P.io (kit/c64/lockstep.js lists its functions).
// - A routine is P.<its listing label>, a function of what the game hands it in registers (a, x, y)
//   that returns what its caller reads from them. The sound driver's three copies of one voice share
//   their functions, which take the voice.
// - Where a routine of the game leaves its caller as well (two PLAs), the port's returns true or false
//   and the caller returns too.
// - The game does its work in the main program, and shows it in interrupts: the raster's, and a
//   timer's that are not maskable. What both sides use (IRQ_BYTES) the main program reads through P.r
//   and writes through P.w, once for each time the game's code does.
// - A routine that waits, or that can lead to one that does, is a generator, called with yield*. It
//   yields { cp: a } where the game's program counter has reached a (CHECKPOINTS), { wait: line }
//   for a wait for the beam, { cycles: 0 } inside long work, where the page's clock may stop, and
//   nothing at all for one turn of the loop that waits for a count to change.
// - The interrupt handlers are plain functions, by the address the game puts in $FFFE or $FFFA
//   (g-irq.js). They count their cycles as they go (P.tick), so that the page's clock has each write
//   to a chip where the game's falls; the page charges every other routine its measured time.
(function (root) {
'use strict';
const G = root.LedStormGroups = root.LedStormGroups || {};
const CHECKPOINTS = [0x13EB, 0x13F1, 0x13F4, 0x13F7, 0x13FA, 0x13FD, 0x1400, 0x1403, 0x140A, 0x140D, 0x1410,
  0x13CE, 0x13E0, 0x13E3, 0x4999, 0x499F];
const WAITS = [0x153B, 0x50CC];
// what the interrupts write and the main program reads, first and last of each run: the two counts
// of frames, fuel_left, which holds whether a tune plays while the title and the map are shown, and the
// lines of the sprites' splits, which find_ground takes for a row of the screen (g-actors.js), and what
// it then takes for the ground: the sprites' pointers behind the picture, the moving background's
// pixels behind those, and the vectors. For a car that falls off the bottom it can read on past $FFFF,
// where the sprites' counters of the interrupts are, and the registers the interrupts put away ($08-$0A),
// which the port has none of: the lockstep hands it the game's, and the page has zeros there
const SHARED = [[0x08, 0x0A], [0x0D, 0x0E], [0x26, 0x26], [0x31, 0x32], [0x34, 0x35], [0x0619, 0x062D], [0xC7F8, 0xC87F], [0xFFFA, 0xFFFF]];
const IRQ_BYTES = [];
for (const [a, b] of SHARED) for (let x = a; x <= b; x++) IRQ_BYTES.push(x);
function makePort(M, io) {
  const P = { M, IRQ_BYTES, CHECKPOINTS, WAITS, TIMED: new Set() };
  // P.io is one object for good, so that a routine may keep it: giving P a new set of chips (the
  // lockstep does) replaces its members
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  const shared = new Uint8Array(65536);
  for (const a of IRQ_BYTES) shared[a] = 1;
  P.r = a => (shared[a] && IO.irqByte ? IO.irqByte(a) : M[a]);
  P.w = (a, v) => { if (IO.store) IO.store(a, v & 255); else M[a] = v & 255; };
  // a 16-bit pointer kept in two bytes, low first
  P.word = a => M[a] | M[a + 1] << 8;
  P.setWord = (a, v) => { M[a] = v & 255; M[a + 1] = v >> 8 & 255; };
  P.vic = (r, v) => IO.vicWrite(r, v & 255);
  P.colour = (i, v) => IO.colourWrite(i & 0x3FF, v & 255);
  // a byte the video chip reads as soon as it is written, a sprite's pointer: the page notes when
  P.show = (a, v) => { if (IO.show) IO.show(a, v & 255); P.w(a, v); };
  // the processor's interrupt flag, which the page's clock keeps
  P.sei = () => { if (IO.sei) IO.sei(); };
  P.cli = () => { if (IO.cli) IO.cli(); };
  // n cycles of the processor's time, in a handler: the page's clock moves on by them. The lockstep
  // has no use for them.
  P.tick = n => { if (IO.tick) IO.tick(n); };
  P.timed = o => { for (const k of Object.keys(o)) { P[k] = o[k]; P.TIMED.add(k); } };
  for (const name of Object.keys(G)) G[name](P);
  return P;
}
root.LedStormPort = { makePort, IRQ_BYTES, CHECKPOINTS, WAITS };
})(typeof window !== 'undefined' ? window : globalThis);
