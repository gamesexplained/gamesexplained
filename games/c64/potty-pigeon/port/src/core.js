// Potty Pigeon's port: P, the game's routines on the game's memory. Each group of routines is a
// file of its own that adds its functions to P (PPGroups); this makes P and installs them.
//
// The conventions every routine keeps:
// - P.M is the game's 64 KB, read and written at the game's addresses. The game runs with the
//   processor port at $37 on the title and $36 in play: the KERNAL ROM stays in at $E000 and the
//   chips at $D000, so the port writes the video chip, the SID, colour RAM and CIA 1 through P.io
//   (kit/c64/lockstep.js lists its functions), never through M, and reads them through it too.
// - A routine is P.<its listing label>(r): r holds the registers it is entered with ({ a, x, y }),
//   those it reads, and it returns what its callers read of the registers it leaves. That is the
//   kit's standIn's form, so the game's own code can stand in for a routine in the tests.
// - A routine that lets time pass (a raster wait, a busy delay, a loop that waits for a key) is a
//   generator, called with yield*: a bare yield for each turn of a loop that polls, { cp: a } at a
//   checkpoint, { cycles: n, at: a } for a delay loop's time. P.CHECKPOINTS lists the places the
//   main program yields, and P.WAITS the raster wait's exit.
// - The game is a program of long jumps: P.main runs from its first instruction ($6499, the SYS
//   target), and each part returns the address it jumps to next.
// - Three raster interrupts (src/g-irq.js, src/g-title.js, src/g-death.js) are plain functions,
//   each run whole: none clears I.
// - P.opts.repaired: the main loop calls $9C72 (the in-game tune and the twig and nest routine,
//   then the pause check) instead of $9C75, as the Gremlin release did. The Cosmi release as it
//   was sold never runs that routine; with the switch on, the twigs and the nest work.
(function (root) {
'use strict';
const G = root.PPGroups = root.PPGroups || {};
// The bytes an interrupt writes that the main program reads in a stretch, and those both write.
// The play interrupt's read of the keyboard and stick leaves its key code in $CB, which the main
// loop reads; it moves the birds, planes, balloons, cars, cat, walker and rival, and the carried
// twig, whose places and frames ($1770-$17B9) and the twig flag ($5624) the hit tests read.
const IRQ_BYTES = [0xCB, 0x5624];
for (let a = 0x1770; a <= 0x17B9; a++) IRQ_BYTES.push(a);
const IRQ_SET = new Set(IRQ_BYTES);
const STORE_BYTES = new Set([]);

function makePort(M, io, opts = {}) {
  const P = { M, CHECKPOINTS: [], WAITS: [], opts: Object.assign({ repaired: false }, opts.game || {}) };
  P.N = {};
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  P.irqByte = a => (IO.irqByte && IRQ_SET.has(a) ? IO.irqByte(a) : M[a]);
  P.store = (a, v) => { v &= 255; if (IO.store && STORE_BYTES.has(a)) IO.store(a, v); else M[a] = v; };
  P.sei = () => { if (IO.sei) IO.sei(); };
  P.cli = () => { if (IO.cli) IO.cli(); };
  P.count = k => { P.N[k] = (P.N[k] || 0) + 1; };
  // The chips at $D000-$DFFF and RAM everywhere else, as the processor port shows them in play
  P.rd = a => (a >= 0xD000 && a < 0xE000 ? IO.read(a) : M[a]);
  P.wr = (a, v) => { if (a >= 0xD000 && a < 0xE000) IO.write(a, v & 255); else M[a] = v & 255; };
  const only = opts.only || null;
  for (const name of Object.keys(G)) if (!only || only.includes(name)) G[name](P);
  if (opts.standIn) opts.standIn(P);
  return P;
}

// The KERNAL's CHROUT ($FFD2) with CHR$(147), the one call the game makes of it (game_start,
// $5E5F), as far as the game sees it: the screen at HIBASE ($0288) filled with spaces and colour
// RAM with the cursor's colour ($0286). What the screen editor keeps in its own zero page the game
// never reads. The simulator holds no ROM, so the game on the kit's C64 calls this as a hook too
// (port/test/lib.js), on k = { M, colourWrite(i, v) }.
function clearScreen(k) {
  const M = k.M;
  const base = M[0x0288] << 8;
  for (let i = 0; i < 1000; i++) { M[(base + i) & 0xFFFF] = 0x20; k.colourWrite(i, M[0x0286] & 15); }
}

root.PPPort = { makePort, IRQ_BYTES, STORE_BYTES: [...STORE_BYTES], clearScreen };
})(typeof window !== 'undefined' ? window : globalThis);
