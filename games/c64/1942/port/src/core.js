// 1942's port: P, the game's routines on the game's memory. Each group of routines is a file of its
// own that adds its functions to P (Play1942Groups); this makes P and installs them. The names of
// the game's variables and tables are the listing's (Play1942Names, port/src/names.js).
//
// The conventions every routine keeps:
// - P.M is the game's 64 KB, read and written at the game's addresses, the operands its code changes
//   included. The chips are reached through P.io (kit/c64/lockstep.js lists its functions).
// - A routine is P.<its listing label>, a function of what the game hands it in registers (a, x, y)
//   that returns what its caller reads from them. The routines that do the same for the left wingman
//   and the right, or for each of the three voices, share one function that takes which.
// - The game shares its work between the main program (the landscape, the shots, every collision,
//   the message screens) and the raster interrupts (the scroll, the player, the enemies, the waves,
//   the sound), and each reads what the other writes. Such a byte (IRQ_BYTES) is read through P.r
//   and written through P.w, once for each time the game's code does.
// - A routine that waits, or that can lead to one that does, is a generator, called with yield*. It
//   yields { cp: a } where the game's program counter has reached a (CHECKPOINTS), with own cycles
//   for a delay loop's turns, and nothing at all for one turn of the loop that waits for a flag.
// - The interrupt handlers are plain functions, one for each address the game puts in $FFFE
//   (g-irq.js). They count their cycles as they go (P.tick), so that the page's clock has each write
//   to a chip where the game's falls; the page charges every other routine its measured time.
// - P.carry is the processor's carry as the main program goes: the player's explosion subtracts with
//   whatever the shots left there (check_player), so the shots and the hits keep it.
// - RESTORE and the page's stage picker leave wherever the program is: P.jump(where) is thrown into
//   it, and P.main starts again from there.
(function (root) {
'use strict';
const G = root.Play1942Groups = root.Play1942Groups || {};
const GEN = new Set(`
  main start_up attract_loop new_game game_loop play_frame check_player lose_life silence_voices wait_x
  screen_on screen_off raster_only start_play_interrupts start_overlay_interrupts start_title_interrupts
  reset_game begin_stage next_stage advance_map draw_landscape show_overlay show_scores show_title
  enter_high_score insert_score show_get_ready show_stage_bonus show_life_lost
`.trim().split(/\s+/));
const CHECKPOINTS = [0x0AA4, 0x0AAD, 0x0AC2, 0x0C80, 0x0C89, 0x162C, 0x166C, 0x1685, 0x1FE9, 0x8041, 0x8B6E, 0x8B81];
// what the interrupts write and the main program reads, first and last of each run
const SHARED = [[0x3F, 0x3F], [0x44, 0x45], [0x55, 0x56], [0x66, 0x66], [0x68, 0x68], [0x6F, 0x70], [0x8F, 0x92], [0xA5, 0xA5],
  [0xB0, 0xB0], [0xB2, 0xB2], [0xBE, 0xC2], [0xC8, 0xC8], [0x0CBD, 0x0CBF], [0x0CC2, 0x0CC2], [0x0CC9, 0x0CC9], [0x0D07, 0x0D26], [0x0D2F, 0x0D5A], [0x0DA3, 0x0DA4],
  [0x0EB2, 0x0EE0], [0x0F4D, 0x1018], [0x1056, 0x1061], [0x10D0, 0x10D6], [0x112C, 0x112D], [0x113C, 0x113C], [0x116F, 0x116F], [0x1250, 0x1254],
  [0x2EFD, 0x2F02], [0x4452, 0x4458], [0x446E, 0x4474], [0xE082, 0xE083], [0xEA06, 0xEA07], [0xFFFE, 0xFFFF]];
const IRQ_BYTES = [];
for (const [a, b] of SHARED) for (let x = a; x <= b; x++) IRQ_BYTES.push(x);
const JUMP = function Jump(go) { this.go = go; };
function makePort(M, io) {
  const P = { M, GEN, IRQ_BYTES, CHECKPOINTS, TIMED: new Set(), carry: 0 };
  // P.io is one object for good, so that a routine may keep it: giving P a new set of chips (the
  // lockstep does) replaces its members
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  const shared = new Uint8Array(65536);
  for (const a of IRQ_BYTES) shared[a] = 1;
  P.r = a => (shared[a] && IO.irqByte ? IO.irqByte(a) : M[a]);
  P.w = (a, v) => { if (IO.store) IO.store(a, v & 255); else M[a] = v & 255; };
  P.inc = a => { const v = P.r(a) + 1 & 255; P.w(a, v); return v; };
  P.dec = a => { const v = P.r(a) - 1 & 255; P.w(a, v); return v; };
  // a 16-bit pointer kept in two bytes, low first
  P.word = a => M[a] | M[a + 1] << 8;
  P.setWord = (a, v) => { M[a] = v & 255; M[a + 1] = v >> 8 & 255; };
  P.vic = (r, v) => IO.vicWrite(r, v & 255);
  // a byte the video chip reads as soon as it is written, a sprite's pointer: the page notes when
  P.show = (a, v) => { if (IO.show) IO.show(a, v & 255); P.w(a, v); };
  // the processor's interrupt flag, which the page's clock keeps
  P.sei = () => { if (IO.sei) IO.sei(); };
  P.cli = () => { if (IO.cli) IO.cli(); };
  P.cpuPort = 0x37;
  // n cycles of the processor's time, in a handler: the page's clock moves on by them. The lockstep
  // has no use for them.
  P.tick = n => { if (IO.tick) IO.tick(n); };
  P.timed = o => { for (const k of Object.keys(o)) { P[k] = o[k]; P.TIMED.add(k); } };
  P.jump = go => new JUMP(go);
  P.isJump = e => e instanceof JUMP;
  for (const name of Object.keys(G)) G[name](P);
  return P;
}
root.Play1942Port = { makePort, GEN, IRQ_BYTES, CHECKPOINTS };
})(typeof window !== 'undefined' ? window : globalThis);
