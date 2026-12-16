// Jack the Nipper II's port: P, the game's routines on the game's memory. Each group of routines is
// a file of its own that adds its functions to P (JackGroups); this makes P and installs them.
//
// The conventions every routine keeps:
// - P.M is the game's 64 KB, read and written at the game's addresses, self-modified operands
//   included. The game runs with the processor port at $05 (all RAM, the chips at $D000-$DFFF), so
//   the port writes the video chip, the SID, colour RAM and the CIAs through P.io (kit/c64/
//   lockstep.js lists its functions), never through M, and reads them through it too. P.rd and
//   P.wr take an address that may fall either side ($D004,y).
// - A routine is P.<its listing label>(r): r holds the registers it is entered with ({ a, x, y,
//   c }, those it reads), and it returns the registers it leaves ({ a, x, y }, and c or z where a
//   caller reads them). That is the kit's standIn's form, so the game's own code can stand in for
//   any routine not yet written (in the tests only).
// - A routine that waits (for fire, for a tune to end), or calls one that does, is a generator: it
//   yields where time passes, as kit/c64/lockstep.js describes (a bare yield for each turn of a
//   loop that polls, { cp: a } at a checkpoint), and is called with yield*. GEN lists them, and
//   P.CHECKPOINTS the places the main program yields, which each group adds to.
// - The game's frame is the raster interrupt's: game_frame_band clears I and then runs every
//   routine of play, so the panel's and the border's bands come inside it (kit/c64/machine.js,
//   nest). Its routines are plain functions, each run whole when the interrupt comes. The main
//   program does the work that takes longer than a frame: it decodes the map into the character
//   buffer, puts the game back at the last checkpoint, and runs the slower jobs.
// - A game ends with a jump to cold_start from the main program (RUN/STOP while paused, the last
//   life). The port throws P.RESTART there, which unwinds to P.main, and P.main starts again.
// - A byte the interrupt writes and the main program reads in the middle of a stretch (IRQ_BYTES)
//   is read through P.irqByte(a) wherever the main program reads it: on the page that is M[a]; in
//   the lockstep it is what the game's code read there, since where an interrupt falls is the
//   game's own race.
(function (root) {
'use strict';
const G = root.JackGroups = root.JackGroups || {};
const GEN = new Set(`
  main resume cold_start main_loop credits_screen decode_map_to_buffer decode_if_asked
  game_won_check game_over_check
`.trim().split(/\s+/));
// The bytes the interrupt writes that the main program reads after it (kit/c64/lockstep.js,
// irqBytes): the tune's playing flag, the sound requests, the view's and the warp's state the
// main loop reads, the map pointer the decode starts from, the decode request, Jack's death, the way out and the game's end, the pocket
// to draw, the points due, a trick, the lives and the tricks done.
const IRQ_BYTES = [0xE006, 0x04BB, 0x04BC, 0x04BD, 0x02A9, 0x02AA, 0x02B9, 0x02F2, 0x02F3, 0x02F4, 0x02F5, 0x02F6,
  0x02FF, 0x02CB, 0x04B9, 0x04B8, 0x0485, 0x0465, 0x046D, 0x0499, 0x046E];
const IRQ_SET = new Set(IRQ_BYTES);
const RESTART = { restart: true };
function makePort(M, io, opts = {}) {
  const P = { M, GEN, CHECKPOINTS: [], inIrq: 0 };
  // The main program's work whose length varies, counted for the page's pacing; the interrupt's
  // own go in P.NI.
  P.N = {};
  P.NI = {};
  Object.defineProperty(P, 'RESTART', { value: RESTART });
  // P.io is one object for good, so that a routine may keep it (const io = P.io): giving P a new
  // set of chips (the lockstep does) replaces its members
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  P.irqByte = a => (IO.irqByte && !P.inIrq && IRQ_SET.has(a) ? IO.irqByte(a) : M[a]);
  Object.defineProperty(P, 'IRQ_SET', { value: IRQ_SET });
  // The processor's interrupt flag, which the page's clock needs and the lockstep does not
  P.sei = () => { if (IO.sei) IO.sei(); };
  P.cli = () => { if (IO.cli) IO.cli(); };
  // A turn of a routine's work counted for the page's pacing
  P.count = (k, n = 1) => { const c = P.inIrq ? P.NI : P.N; c[k] = (c[k] || 0) + n; };
  // A checkpoint of the main program
  Object.defineProperty(P, 'cp', { value: function* (a) { yield { cp: a }; } });
  // The chips at $D000-$DFFF, as the processor port's $05 shows them, and RAM everywhere else.
  P.rd = a => (a >= 0xD000 && a < 0xE000 ? IO.read(a) : M[a]);
  P.wr = (a, v) => { if (a >= 0xD000 && a < 0xE000) IO.write(a, v & 255); else M[a] = v & 255; };
  // A word kept low byte first
  P.w = a => M[a] | M[a + 1] << 8;
  P.sw = (a, v) => { M[a] = v & 255; M[a + 1] = (v >> 8) & 255; };
  const only = opts.only || null;
  for (const name of Object.keys(G)) if (!only || only.includes(name)) G[name](P);
  if (opts.standIn) opts.standIn(P);
  return P;
}
root.JackPort = { makePort, GEN, IRQ_BYTES, RESTART };
})(typeof window !== 'undefined' ? window : globalThis);
