// Hunter's Moon's port: P, the game's routines on the game's memory. Each group of routines is a file
// of its own that adds its functions to P (HunterGroups); this makes P and installs them. The names of
// the game's variables and tables are the listing's (HunterNames, port/src/names.js).
//
// The conventions every routine keeps:
// - P.M is the game's 64 KB, read and written at the game's addresses, self-modified operands
//   included. The chips are reached through P.io (kit/c64/lockstep.js lists its functions).
// - A routine is P.<its listing label>, a function of what the game hands it in registers.
// - The game shares its work between the main program and the raster interrupt, which change bytes
//   under each other (IRQ_BYTES). The main program reads such a byte through P.I, as often as the
//   game does and in its order, and writes it through P.store. The interrupt reads P.M.
// - A routine that waits is a generator, called with yield*. It yields { cp: a } where the game's
//   program counter has reached a (CHECKPOINTS), once a turn in a loop that waits for a byte, and
//   { wait: line } where it waits for the beam (WAITS, where those loops end).
// - Q, C64-Wiki's restart and the end of the game all leave by a JMP to the cold start: the port
//   throws P.jump() and P.main starts again, as the game does with its stack reset. Fire in the
//   ending does it from inside the interrupt, which sets P.leave for the main program to see.
(function (root) {
'use strict';
const G = root.HunterGroups = root.HunterGroups || {};
const GEN = new Set(`
  main cold_start init_tables title title_controls_turn main_loop level_over level_load level_begin
  game_over_check wait_fire frame_wait frame_count level_won_show offduty starmap starmap_choose
  starmap_draw pause_menu game_over_screen end_prepare end_sequence end_shimmer_main until raster_wait
  bonus_over level_next life_next level_from system_message offduty_play title_shows title_show_scores
  menu_choice hiscore_enter
`.trim().split(/\s+/));
const CHECKPOINTS = [
  // the main loop, a stop before each routine
  0x1A17, 0x1A1C, 0x1A1F, 0x1A5E, 0x1A61, 0x1A64, 0x1A67, 0x1A6A, 0x1A6D, 0x1A70, 0x1A73, 0x1A76, 0x1A79, 0x1A7C, 0x1A8C,
  // the start and the title
  0x1913, 0x8DE2, 0x8DF4, 0x8E2E, 0x8E68, 0x8ED2, 0x8EE2, 0x19BA,
  // between levels
  0x377E, 0x3866, 0x386E, 0x3871, 0x387B, 0x387E, 0x3888, 0x388B, 0x3891, 0x38ED, 0x3A72, 0x3A84, 0x3A87, 0x3A9C, 0x3A9F,
  0x3AB4, 0x3ADB, 0x3AF3, 0x3B17, 0x3B83, 0x3BAF, 0x3C3F, 0x3C42, 0x3C48, 0x3C4B, 0x3C65,
  0x3CE4, 0x3CF6,
  // Off-Duty mode
  0x4323, 0x4370, 0x4376, 0x43C9, 0x4402,
  // the starmap
  0x8517, 0x851A, 0x878C, 0x878F, 0x87A1, 0x87A4, 0x8861, 0x8864, 0x8769,
  // the game-over screen
  0x91D7, 0x921E, 0x922F, 0x9249, 0x924F, 0x928F, 0x929F, 0x92C2, 0x92EE, 0x92F4, 0x9309,
  // the pause menu
  0x93E4, 0x93F6, 0x9430, 0x9485, 0x94C8, 0x94CE, 0x950D, 0x9513, 0x9562, 0x9568,
  // the ending
  0x0500, 0x0503, 0x0578, 0x057B,
];
const WAITS = [0x3785, 0x432A];
// What the raster interrupt writes and the main program reads
const IRQ_BYTES = [0x03, 0x04, 0x05, 0x0A, 0x2D, 0x3F, 0x44, 0x45, 0x46, 0x47, 0x4B, 0x55, 0x65, 0x17B6, 0x1D2B, 0x200A, 0x229F,
  0x29C1, 0x29C5, 0x29C6, 0x2C3B, 0x2C3C, 0x2C3F, 0x3434, 0x3435, 0x3436, 0x3437, 0x3BB6, 0x3BB7, 0x3BBA, 0x4277, 0x8F7A, 0x8F7C,
  0x8F7D, 0x8F7E, 0x9043, 0x9A1D, 0x9A1E, 0x9A1F, 0x9A20, 0x9A21, 0x9A22, 0x9A23, 0x9A24, 0x9A25, 0x9A26,
  0xB7F8, 0xB7F9, 0xB7FA, 0xB7FB, 0xB7FC, 0xB7FD, 0xB7FE, 0xB7FF];
const JUMP = function Jump() {};
function makePort(M, io) {
  const P = { M, GEN, CHECKPOINTS };
  // work whose length varies, counted for the page's pacing (port/scripts/time-routines.js)
  P.N = {};
  P.count = (k, n = 1) => { P.N[k] = (P.N[k] || 0) + n; };
  // P.io is one object for good, so that a routine may keep it: giving P a new set of chips (the
  // lockstep does) replaces its members
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  P.store = (a, v) => { if (IO.store) IO.store(a, v & 255); else M[a] = v & 255; };
  P.I = a => (IO.irqByte ? IO.irqByte(a) : M[a]);
  // the processor's interrupt flag and its port ($01), which the page's clock keeps
  P.sei = () => { if (IO.sei) IO.sei(); };
  P.cli = () => { if (IO.cli) IO.cli(); };
  P.cpuPort = 0x37;
  // the port reads back at $01, and a level of type 0 copies the memory from $0000 on as a picture
  P.bank = v => { P.cpuPort = M[1] = v; };
  P.leave = false;
  // n cycles of the processor's time: the page's clock moves on by them, so that each write to a chip
  // or to the hidden screen falls where the game's does. The lockstep has no use for them.
  P.tick = n => { if (IO.tick) IO.tick(n); };
  P.jump = () => new JUMP();
  P.isJump = e => e instanceof JUMP;
  P.word = a => M[a] | M[(a + 1) & 0xFFFF] << 8;
  P.setWord = (a, v) => { M[a] = v & 255; M[(a + 1) & 0xFFFF] = (v >> 8) & 255; };
  // the byte at a one up or down, and its new value: ++M[a] would give 256 where the byte goes to 0
  P.inc = a => { M[a]++; return M[a]; };
  P.dec = a => { M[a]--; return M[a]; };
  P.neg = a => (M[a] & 0x80) !== 0;                // a flag byte, set when negative
  P.random = () => IO.sidRead(0x1B);               // the noise voice's oscillator
  // whether a key is down: the row's line pulled low, the column read
  P.key = (row, bit) => { IO.ciaWrite(0, row); return (IO.ciaRead(1) & bit) === 0; };
  // wait until done(), a turn at a time, the loop's head at the checkpoint at
  P.until = function* (at, done) { do yield { cp: at }; while (!done()); };
  // wait for the beam to be past line $E0
  P.raster_wait = function* (at) { yield { cp: at }; yield { wait: Math.max(0xE0, IO.vicRead(0x12)) }; };
  for (const name of Object.keys(G)) G[name](P);
  return P;
}
root.HunterPort = { makePort, GEN, CHECKPOINTS, WAITS, IRQ_BYTES };
})(typeof window !== 'undefined' ? window : globalThis);
