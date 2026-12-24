// Citadel's port: P, the game's routines on the game's memory. Each group of routines is a file of
// its own that adds its functions to P (CitadelGroups); this makes P and installs them. The names
// of the game's variables and tables are the listing's (CitadelNames, port/src/names.js).
//
// The conventions every routine keeps:
// - P.M is the game's 64 KB, read and written at the game's addresses, the operands the game changes
//   in its own code included. The chips are reached through P.io (kit/c64/lockstep.js lists its
//   functions).
// - A routine is P.<its listing label>, a function of what the game hands it in registers.
// - The main program is generators, called with yield*. P.at(a) names the place a the game's program
//   counter has reached, P.turn() is one turn of a loop that waits. GEN lists them, CHECKPOINTS the
//   addresses.
// - A game restarted with Q leaves the interrupt it was read in and never comes back: the handler
//   sets P.restart, and the main program, at its next turn, throws and starts the title again.
// - The interrupt handlers are plain functions (P.IRQS). They count their cycles as they go
//   (P.tick), so that the page's clock has each write to a chip where the game's falls.
// - The main program writes a byte the interrupts write too through P.store (st below), and reads
//   one it may find changed under it through P.irqByte.
(function (root) {
'use strict';
const G = root.CitadelGroups = root.CitadelGroups || {};
const GEN = new Set(`
  main set_up_game main_loop draw_and_check find_traps run_guards change_level enter_level show_level city_intro place_monitor build_level set_up_traps load_traps
  bars_and_fire title_screen show_credits show_drones enter_name leave_name spell_name wait_frames music_ends at turn rest
`.trim().split(/\s+/));
// Where the main program stops: at each call of the main loop and of the two long steps in it, and
// where each wait of the other screens lets the game on
const CHECKPOINTS = [
  0x11D8, 0x11E7, 0x11EA, 0x11ED, 0x11F0, 0x11F3, 0x11F8,              // main_loop
  0x217F, 0x219B, 0x219E, 0x21BF, 0x21C2, 0x287F, 0x2882,              // draw_and_check, find_traps
  0x2B48, 0x2B4B, 0x2B51, 0x2B54, 0x2B5A, 0x2B5D, 0x2B63, 0x2B66, 0x2B6C,   // run_guards
  0x317C, 0x31A5, 0x32FC, 0x366E, 0x3307, 0x3359, 0x33B5, 0x33C1, 0x33E1,      // change_level, enter_level
  0xB026, 0xB0B0, 0xB0CA,                                              // city_intro
  0xA3F2, 0xA401, 0xA406, 0xA409, 0xA43B, 0xA43E, 0xA419, 0xA44E, 0xA458, 0xA532,      // title_screen
  0xAD12, 0xB3DC,                                      // its pages
  0xB1AE, 0xB1D4, 0xB2A6, 0xB2B0, 0xB2B6, 0xB2C0,      // enter_name
];
class Restart { }
function makePort(M, io) {
  const P = { M, GEN, CHECKPOINTS, restart: false };
  // P.io is one object for good, so that a routine may keep it: giving P a new set of chips (the
  // lockstep does) replaces its members
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  // work whose length varies, counted for the page's pacing (port/scripts/time-routines.js)
  P.N = {};
  P.count = (k, n = 1) => { P.N[k] = (P.N[k] || 0) + n; };
  P.store = (a, v) => { if (IO.store) IO.store(a, v & 255); else M[a] = v & 255; };
  P.irqByte = a => (IO.irqByte && IO.irqBytes && IO.irqBytes.has(a) ? IO.irqByte(a) : M[a]);
  // the processor's interrupt flag, which the page's clock keeps
  P.sei = () => { if (IO.sei) IO.sei(); };
  P.cli = () => { if (IO.cli) IO.cli(); };
  // n cycles of the processor's time in a handler, or in a loop of the main program that follows
  // the beam: the page's clock moves on by them. The lockstep has no use for them.
  P.tick = n => { if (IO.tick) IO.tick(n); };
  // the places and the turns
  const left = () => { if (P.restart) { P.restart = false; throw new Restart(); } };
  P.at = function* (a) { yield { cp: a }; left(); };
  P.turn = function* () { yield; left(); };
  // a place in a long piece of work where the page's clock may stop for the end of a frame
  P.rest = function* () { yield { cycles: 0 }; left(); };
  P.isRestart = e => e instanceof Restart;
  P.newGame = () => new Restart();
  P.wr = (a, v) => { if (a >= 0xD000 && a < 0xE000) IO.write(a, v & 255); else M[a] = v & 255; };
  P.word = a => M[a] | M[(a + 1) & 0xFFFF] << 8;
  // where the map keeps the middle of a cell's first column, for the row a cell is on: ASL, ASL, ADC
  // #$41, with the carry the second shift leaves
  P.cell_row = cy => 4 * cy + 0x41 + (cy >> 6 & 1);
  // the sum of two bytes and a carry in decimal, as the 6510 adds them: [sum, carry]
  P.bcd = (a, b, c) => {
    let lo = (a & 15) + (b & 15) + c; if (lo > 9) lo += 6;
    let hi = (a >> 4) + (b >> 4) + (lo > 15 ? 1 : 0); if (hi > 9) hi += 6;
    return [(hi << 4 | lo & 15) & 255, hi > 15 ? 1 : 0];
  };
  for (const name of Object.keys(G)) G[name](P);
  return P;
}
root.CitadelPort = { makePort, GEN, CHECKPOINTS };
})(typeof window !== 'undefined' ? window : globalThis);
