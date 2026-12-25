// The Way of the Exploding Fist's port: P, the game's routines on the game's memory. Each group of
// routines is a file of its own that adds its functions to P (FistGroups); this makes P and installs
// them. The names of the game's variables and tables are the listing's (FistNames, port/src/names.js).
//
// The conventions every routine keeps:
// - P.M is the game's 64 KB, read and written at the game's addresses, self-modified operands
//   included. In play the processor port shows the chips at $D000-$DFFF and RAM everywhere else;
//   P.rd and P.wr reach the chips where a routine walks a pointer over them, and P.io
//   (kit/c64/lockstep.js lists its functions) is used where it names a register.
// - A routine is P.<its listing label>, a function of what the game hands it in registers (x, the
//   fighter, 0 or 1, for most) that returns what its caller reads from them.
// - A routine that waits for the raster, or calls one that does, is a generator, called with yield*:
//   it yields { cp: a } where the game's program counter has reached a (kit/c64/lockstep.js), with
//   the line it waited for if it did (P.beam). GEN lists them.
// - F5 leaves a game from the middle of an exchange by a JMP to main_loop: the port throws
//   P.jump('main_loop'), and P.main starts the loop again. The game leaves the return addresses on
//   the stack, which goes round its page and never returns to them.
// - The interrupt handlers are plain functions, one for each address the game puts in $FFFE,
//   started by P.interrupt, which does what each of the game's does first: looks whether the speech
//   timer is due, and hands over to speech_irq if so, with interrupts let in (P.cli). They count
//   their instructions' cycles as they go (P.tick).
// - A byte the interrupt writes and the main program reads (IRQ_BYTES) is read through P.irqByte,
//   and one both write is written by the main program through P.store.
(function (root) {
'use strict';
const G = root.FistGroups = root.FistGroups || {};
const GEN = new Set(`
  main main_loop attract_mode one_player_game two_player_game one_player_bout two_player_bout
  demo_bout run_exchange fighter_update play_end_animation play_both_end_animations bull_round
  wait_y_frames wait_6x_frames time_bonus_count hiscore_after_game hiscore_type_name
`.trim().split(/\s+/));
// speech_state, which speech_irq sets when a sample has ended and the bull round reads
const IRQ_BYTES = [0x33];
// where the main program stops: after each raster wait, at the start of a pass of the exchange loop
// ($1AA3), and after the read of the sprite collisions ($281D)
const CHECKPOINTS = [0x1A9D, 0x1AA3, 0x281D, 0x1E3F, 0x1E5F, 0x1368, 0x21D8, 0x14EE];
const JUMP = function Jump(go) { this.go = go; };
function makePort(M, io) {
  const P = { M, GEN, IRQ_BYTES, CHECKPOINTS, rc: 0 };
  // work whose length varies, counted for the page's pacing (port/scripts/time-routines.js)
  P.N = {};
  P.count = (k, n = 1) => { P.N[k] = (P.N[k] || 0) + n; };
  // P.io is one object for good, so that a routine may keep it: giving P a new set of chips (the
  // lockstep does) replaces its members
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  P.irqByte = a => (IO.irqByte ? IO.irqByte(a) : M[a]);
  P.store = (a, v) => { if (IO.store) IO.store(a, v & 255); else M[a] = v & 255; };
  // the processor's interrupt flag, which the page's clock keeps and the lockstep does not need
  P.sei = () => { if (IO.sei) IO.sei(); };
  P.cli = () => { if (IO.cli) IO.cli(); };
  // n cycles of the processor's time, in an interrupt handler: the page's clock moves on by them,
  // so that each write to a chip falls where the game's does. The lockstep has no use for them.
  P.tick = n => { if (IO.tick) IO.tick(n); };
  // the page's clock brought up to the work done so far, inside a routine whose work shows on the
  // screen as it goes
  P.pace = () => { if (IO.pace) IO.pace(); };
  P.jump = go => new JUMP(go);
  P.isJump = e => e instanceof JUMP;
  P.rd = a => (a >= 0xD000 && a < 0xE000 ? IO.read(a) : M[a]);
  P.wr = (a, v) => { if (a >= 0xD000 && a < 0xE000) IO.write(a, v & 255); else M[a] = v & 255; };
  // a 16-bit pointer kept in two bytes, low first
  P.word = a => M[a] | M[(a + 1) & 0xFFFF] << 8;
  P.setWord = (a, v) => { M[a] = v & 255; M[(a + 1) & 0xFFFF] = (v >> 8) & 255; };
  // A loop that polls the raster's low byte, and at, the instruction it lets the game on to: once
  // the beam is on line or later, up to 255 (the byte reads 0 on line 256), at once if it is there
  // already; or with next, when it next comes to line. The lockstep only needs at; the page's clock
  // waits for the line.
  P.beam = function* (at, line, next = false) { yield { cp: at, line, next }; };
  for (const name of Object.keys(G)) G[name](P);
  return P;
}
root.FistPort = { makePort, GEN, IRQ_BYTES, CHECKPOINTS };
})(typeof window !== 'undefined' ? window : globalThis);
