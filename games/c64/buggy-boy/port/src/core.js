// Buggy Boy's port: P, the game's routines on the game's memory. Each group of routines is a file of
// its own that adds its functions to P (BuggyGroups); this makes P and installs them. The names of
// the game's variables and tables are the listing's (BuggyNames, port/src/names.js).
//
// The conventions every routine keeps:
// - P.M is the game's 64 KB, read and written at the game's addresses, self-modified operands
//   included. The chips are reached through P.io (kit/c64/lockstep.js lists its functions); a
//   routine whose pointer can stand on colour RAM or on the screen uses P.rd and P.wr.
// - A routine is P.<its listing label>, a function of what the game hands it in registers. Those of
//   the objects by the road take their slot.
// - A routine that waits, or draws the road, is a generator, called with yield*. It yields { cp: a }
//   where the game's program counter has reached a, with what the page's clock waits for if it did:
//   line (the raster past it), frame (line 48 of the next frame), fire (so many turns of 256 of the
//   wait for fire) or turns (of the shorter wait). CHECKPOINTS lists the addresses.
// - The interrupt handlers are plain functions, one for each address the game puts in $FFFE. The
//   first of a race's four runs nearly the whole game, and ends it: it sets P.over, and P.main
//   leaves the race wherever it had got to, as the game's jump out of the interrupt does.
// - A byte the main program's drawing shares with the interrupts (SHARED) is P.shared.<its name>
//   there, which reads it as an interrupt has left it by now.
// - The handlers count their cycles as they go (P.tick), and the routines they call cost
//   their own, so that the page's clock has each write to a chip where the game's falls.
(function (root) {
'use strict';
const G = root.BuggyGroups = root.BuggyGroups || {};
const CHECKPOINTS = [0x0827, 0x0903, 0x0941, 0x0958, 0x0E84, 0x10C0, 0x14E1, 0x2700, 0x2855, 0x2861, 0x2870, 0x2873, 0x2876, 0x2879, 0x287C,
  0x287F, 0x2882, 0x2885, 0x2888, 0x288B, 0x288E, 0x28A0, 0x3967, 0x3C84, 0x8019, 0x853E, 0x886E, 0x9C72, 0xC0FF, 0xED40, 0xF3A1, 0xF7CE, 0xF94C, 0xFBD2];
// What the interrupts change under the main program, which draws the road for six frames and more at a
// time: the main program's routines read and write these through P.shared
const SHARED = `
  road_speed water_rows_to_add tunnel_in_steps tunnel_in_stage tunnel_out_steps tunnel_out_stage buggy_stopped water_kind
  ramp_height wall_stage_timer stop_stage jump_stage water_near_row water_far_row water_row stick_direction
  bend_pending bend_now left_wall_stage tunnel_lit water_colour_on bridge_rails_on bridges_rows bridges_kind
  bridges_far_row bridges_near_row bridge_side_move structure_flag crash_count edge_touch sky_colour
`.trim().split(/\s+/);
function makePort(M, io) {
  const N = root.BuggyNames;
  const P = { M, CHECKPOINTS, over: false };
  // P.io is one object for good, so that a routine may keep it: giving P a new set of chips (the
  // lockstep does) replaces its members
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  // the processor's interrupt flag, which the page's clock keeps and the lockstep does not need
  P.sei = () => { if (IO.sei) IO.sei(); };
  P.cli = () => { if (IO.cli) IO.cli(); };
  // n cycles of the processor's time in an interrupt
  P.tick = n => { if (IO.tick) IO.tick(n); };
  // a byte an interrupt may have changed since the stretch began, as it is now; and a write of one
  P.irqByte = a => (IO.irqByte ? IO.irqByte(a) : M[a]);
  P.store = (a, v) => { if (IO.store) IO.store(a, v & 255); else M[a] = v & 255; };
  P.shared = { at: a => P.irqByte(a), add: (a, n) => { const v = P.irqByte(a) + n & 255; P.store(a, v); return v; } };
  for (const name of SHARED) Object.defineProperty(P.shared, name, { get: () => P.irqByte(N[name]), set: v => P.store(N[name], v) });
  P.rd = a => (a >= 0xD000 && a < 0xE000 ? IO.read(a) : M[a]);
  P.wr = (a, v) => { if (a >= 0xD000 && a < 0xE000) IO.write(a, v & 255); else M[a] = v & 255; };
  P.col = (a, v) => IO.colourWrite(a - 0xD800, v & 15);
  // the bytes the main program has drawn through a pointer, which the page's clock charges for
  P.drawn = 0;
  // a 16-bit number kept in two bytes, low first
  P.word = a => M[a] | M[(a + 1) & 0xFFFF] << 8;
  P.setWord = (a, v) => { M[a] = v & 255; M[(a + 1) & 0xFFFF] = (v >> 8) & 255; };
  // the byte at a one up or down, and its new value: ++M[a] would give 256 where the byte goes to 0
  P.inc = a => { M[a]++; return M[a]; };
  P.dec = a => { M[a]--; return M[a]; };
  for (const name of ['road', 'structures', ...Object.keys(G)].filter((n, i, all) => all.indexOf(n) === i)) G[name](P);
  return P;
}
root.BuggyPort = { makePort, CHECKPOINTS, get IRQ_BYTES() { return SHARED.map(name => root.BuggyNames[name]); } };
})(typeof window !== 'undefined' ? window : globalThis);
