// Gauntlet's port: P, the game's routines on the game's memory. Each group of routines is a file of
// its own that adds its functions to P (GauntletGroups); this makes P and installs them. The names
// of the game's variables and tables are the listing's (GauntletNames, port/src/names.js).
//
// The conventions every routine keeps:
// - P.M is the game's 64 KB, read and written at the game's addresses. The chips are reached
//   through P.io (kit/c64/lockstep.js lists its functions).
// - A routine is P.<its listing label>, a function of what the game hands it in registers. Work the
//   game keeps in scratch bytes and pointers is in variables of the routine's own.
// - A byte that the raster interrupts write and the main program reads or writes is one of SHARED.
//   The main program reads it with R and writes it with W, as often and in the same order as the
//   game does, so that the lockstep can hand it what the game read. In an interrupt both are plain.
// - A routine that waits is a generator, called with yield*. It waits for a byte an interrupt
//   changes, or for a raster line, with a bare yield a turn, and it yields { cp: a } where the
//   game's program counter has reached a. GEN lists them, CHECKPOINTS the addresses.
// - The game's random numbers are CIA 1's timers (P.timer) and its own generator (P.random), which
//   the raster line seeds (P.seedLine).
(function (root) {
'use strict';
const G = root.GauntletGroups = root.GauntletGroups || {};
const GEN = new Set(`
  main startup game_start level_begin treasure_loop play_loop wait_raster wait_frame_40 wait_64_frames
  sprites_init_masks irq_install level_start level_intro treasure_intro treasure_end text_screen
  screen_clear sound_wait sfx_wait wait_first_player power_message pickups pickup_take special_power
  poison_eaten
`.trim().split(/\s+/));
// Where the main program stops: each routine of the two play loops, and after each wait
const LOOP = [0x818B, 0x8190, 0x8193, 0x8196, 0x8199, 0x81A7, 0x81AA, 0x81AD, 0x81B0, 0x81B3, 0x81B6, 0x81B9,
  0x81BC, 0x81BF, 0x81C2, 0x81C5, 0x81C8, 0x81CB, 0x81CE, 0x81D1,
  0x8120, 0x8125, 0x8128, 0x812E, 0x8131, 0x8134, 0x8137, 0x8145, 0x8148, 0x814B, 0x814E, 0x8154, 0x8157, 0x815A];
const LEVEL = [0x80B2, 0x80B5, 0x80B8, 0x80BE, 0x80C4, 0x80CA, 0x80CD, 0x80D0, 0x80FB, 0x8101, 0x8104, 0x810E];
const WAITS = [0x8BE5, 0x8BFA, 0xAF4F, 0xAFAC, 0xAFDF, 0xCEB7, 0xCEA4, 0xA535];
const CHECKPOINTS = [...LOOP, ...LEVEL, ...WAITS];

// The bytes the interrupts and the main program share, by address and length
const SHARED = [[0xA6, 6], [0xC0, 4], [0x0C00, 0x400], [0x2000, 0x2000], [0x8247, 2], [0x824C, 2], [0x8264, 1],
  [0x8266, 2], [0x825F, 1], [0x8262, 1], [0x8821, 8], [0x882E, 10], [0x8837, 1], [0x8EB0, 4], [0x9071, 2], [0x9100, 8],
  [0x9111, 3], [0x911E, 10], [0x912C, 2], [0x913E, 0x1C], [0x98DB, 2], [0xA03C, 0x20], [0xA854, 4], [0xA85C, 8],
  [0xABE7, 2], [0xB65F, 1], [0xB669, 8], [0xB92F, 4], [0xBA66, 1], [0xC40C, 2], [0xCCC9, 6], [0xCCD1, 1]];

function makePort(M, io) {
  const P = { M, GEN, CHECKPOINTS, SHARED };
  // work whose length varies, counted for the page's pacing (port/scripts/time-routines.js)
  P.N = {};
  P.count = (k, n = 1) => { P.N[k] = (P.N[k] || 0) + n; };
  // P.io is one object for good, so that a routine may keep it: giving P a new set of chips (the
  // lockstep does) replaces its members
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  P.inIrq = false;
  P.R = a => (P.inIrq || !IO.irqByte ? M[a] : IO.irqByte(a));
  P.W = (a, v) => { if (P.inIrq || !IO.store) M[a] = v; else IO.store(a, v & 255); };
  P.inc = a => P.W(a, P.R(a) + 1);
  P.dec = a => { const v = (P.R(a) - 1) & 255; P.W(a, v); return v; };
  // the interrupt flag, which the page's clock keeps, and n cycles of the processor's time
  P.sei = () => { if (IO.sei) IO.sei(); };
  P.cli = () => { if (IO.cli) IO.cli(); };
  P.tick = n => { if (IO.tick) IO.tick(n); };
  P.timer = r => (IO.timer ? IO.timer(r) : IO.ciaRead(r));
  P.seedLine = () => (IO.seedLine ? IO.seedLine() : IO.vicRead(0x12));
  // a level's file, by its number (1-128), as the disk gives it; the other files are in memory
  // from the start
  P.files = null;
  // Decimal arithmetic as the 6510 does it, digits above 9 included: poison leaves such a byte in
  // the health. Each returns the byte and leaves the carry in P.carry.
  P.carry = 0;
  P.addBCD = (a, b, c) => {
    let al = (a & 15) + (b & 15) + c;
    if (al >= 10) al = ((al + 6) & 15) + 16;
    let t = (a & 0xF0) + (b & 0xF0) + al;
    if (t >= 0xA0) t += 0x60;
    P.carry = t >= 0x100 ? 1 : 0;
    return t & 255;
  };
  P.subBCD = (a, b, c) => {
    P.carry = a - b - 1 + c >= 0 ? 1 : 0;
    let al = (a & 15) - (b & 15) + c - 1;
    if (al < 0) al = ((al - 6) & 15) - 16;
    let r = (a & 0xF0) - (b & 0xF0) + al;
    if (r < 0) r -= 0x60;
    return r & 255;
  };
  for (const name of Object.keys(G)) G[name](P);
  return P;
}
root.GauntletPort = { makePort, GEN, CHECKPOINTS, SHARED };
})(typeof window !== 'undefined' ? window : globalThis);
