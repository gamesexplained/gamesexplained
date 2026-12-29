// Uridium's port: P, the game's routines on the game's memory. Each group of routines is a file of
// its own that adds its functions to P (UridiumGroups); this makes P and installs them. The names
// of the game's variables and tables are the listing's (UridiumNames, port/src/names.js).
//
// The conventions every routine keeps:
// - P.M is the game's 64 KB, read and written at the game's addresses, self-modified operands
//   included. The chips are reached through P.io (kit/c64/lockstep.js lists its functions); a
//   routine whose pointer can stand on colour RAM or on the screen uses P.rd and P.wr.
// - A routine is P.<its listing label>, a function of what the game hands it in registers.
// - A routine that waits is a generator, called with yield*. It waits for the frame flag, which the
//   raster interrupts count, with a bare yield a turn (P.flagClear, P.flagSet), and for time to
//   pass in delay; and it yields { cp: a } where the game's program counter has reached a. GEN
//   lists them, CHECKPOINTS the addresses.
// - CLR/HOME in a pause leaves for the title by a JMP: the port throws P.jump('title') and P.main
//   starts the title again, as the game does with its stack reset.
// - The interrupt handlers are plain functions, one for each address the game puts in $FFFE. They
//   count their cycles as they go (P.tick), so that the page's clock has each write to a chip
//   where the game's falls.
// - A byte the interrupts and the main program both write (the sound driver's requests, mode and
//   volume, the vector) is written by the main program through P.store.
(function (root) {
'use strict';
const G = root.UridiumGroups = root.UridiumGroups || {};
const GEN = new Set(`
  main title game start_life play_loop life_over fuel_rod_chamber frame_tick frame_autopilot
  frame_coast dreadnought_destruct shift_rows_left count_bonus use_title_irq use_play_irq
  enter_hiscore enter_letter level_setup title_page message_page demo manta_explodes
  launch_sequence wait_frame pause_check delay wait_fire_release out_of_time
`.trim().split(/\s+/));
// Where the main program stops: after each wait for the frame flag, at the end of each delay, and
// before the one call of the sound driver the main program makes itself
const CHECKPOINTS = [0x0CDC, 0x0CFD, 0x1173, 0x11A8, 0x120D, 0x13C3, 0x13EF, 0x15D8, 0x17D0, 0x17E6,
  0x2186, 0x221A, 0x291C, 0x292E, 0xB24A];
const JUMP = function Jump(go) { this.go = go; };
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
  // the processor's interrupt flag and its port ($01), which the page's clock keeps: the port reads
  // the RAM under the chips from M whatever the game has banked in
  P.sei = () => { if (IO.sei) IO.sei(); };
  P.cli = () => { if (IO.cli) IO.cli(); };
  P.cpuPort = 0x37;
  // n cycles of the processor's time: the page's clock moves on by them. The lockstep has no use
  // for them.
  P.tick = n => { if (IO.tick) IO.tick(n); };
  P.jump = go => new JUMP(go);
  P.isJump = e => e instanceof JUMP;
  P.rd = a => (a >= 0xD000 && a < 0xE000 ? IO.read(a) : M[a]);
  P.wr = (a, v) => { if (a >= 0xD000 && a < 0xE000) IO.write(a, v & 255); else M[a] = v & 255; };
  // a 16-bit number kept in two bytes, low first
  P.word = a => M[a] | M[(a + 1) & 0xFFFF] << 8;
  P.setWord = (a, v) => { M[a] = v & 255; M[(a + 1) & 0xFFFF] = (v >> 8) & 255; };
  // the byte at a one up or down, and its new value: ++M[a] would give 256 where the byte goes to 0
  P.inc = a => { M[a]++; return M[a]; };
  P.dec = a => { M[a]--; return M[a]; };
  P.random = () => IO.sidRead(0x1B);               // the noise voice's oscillator
  // the frame flag, $2F, as the interrupts have left it by now
  const flag = () => (IO.flag ? IO.flag() : M[0x2F]);
  P.flagClear = function* (at) { while (flag()) yield; if (at) yield { cp: at }; };
  P.flagSet = function* (at) { while (!flag()) yield; if (at) yield { cp: at }; };
  for (const name of Object.keys(G)) G[name](P);
  return P;
}
root.UridiumPort = { makePort, GEN, CHECKPOINTS };
})(typeof window !== 'undefined' ? window : globalThis);
