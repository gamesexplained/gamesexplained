// Arkanoid's port: P, the game's routines on the game's memory. Each group of routines is a file of
// its own that adds its functions to P (ArkanoidGroups); this makes P and installs them. The names
// of the game's variables and tables are the listing's (ArkanoidNames, port/src/names.js).
//
// The conventions every routine keeps:
// - P.M is the game's 64 KB, read and written at the game's addresses, self-modified operands
//   included. The chips are reached through P.io (kit/c64/lockstep.js lists its functions).
// - A routine is P.<its listing label>, a function of what the game hands it in registers.
// - A routine that waits is a generator, called with yield*. It waits for the frame's tick
//   (wait_tick), for the tune to end (wait_tune_end) or for a key with a bare yield a turn, and it
//   yields { cp: a } where the game's program counter has reached a. GEN lists them, CHECKPOINTS
//   the addresses.
// - Where the game drops a return address and jumps (PLA, PLA, JMP), the port throws P.jump, and
//   P.main starts the title again.
// - The interrupt handlers are plain functions, one for each address the game puts in $FFFE and
//   $FFFA. They and the drums count their cycles as they go (P.tick), so that the page's clock has
//   each write to a chip where the game's falls.
// - A byte the interrupts write is read by the main program through P.rb and written through
//   P.store.
(function (root) {
'use strict';
const G = root.ArkanoidGroups = root.ArkanoidGroups || {};
const GEN = new Set(`
  main startup main_entry title_screen title_wait_loop drum_play input_menu attract_mode play
  intro_escape_animation new_game_init round_start vaus_appear screen_off_after_tick
  screen_on_after_tick wait_tick wait_tune_end check_vaus_lost game_over resume_player
  doh_defeated doh_dissolve
`.trim().split(/\s+/));
// Where the main program stops: past each wait, at each turn of the menu, before and after each
// drum, and at the end of the start-up's look at the serial port
const CHECKPOINTS = [0xB477, 0xF711, 0xB57A, 0xFEE4, 0xFEEB, 0xB4F2, 0xB4FA, 0xB9E1];
// The bytes the interrupts write and the main program reads, the six sprite pointers they set at the
// end of the screen among them (an enemy near the bottom looks for bricks there); and the ones one
// interrupt reads after another has come inside it, the multiplexer's place in its list
const IRQ_BYTES = [0x0200, 0x0201, 0x0241, 0x0216, 0xDF, 0x2545, 0x2546, 0x2547, 0x24F5, 0x2518, 0x253B,
  0xC3FA, 0xC3FB, 0xC3FC, 0xC3FD, 0xC3FE, 0xC3FF, 0x04, 0x08, 0x09, 0xFFFE];
const JUMP = function Jump() {};
function makePort(M, io) {
  const P = { M, GEN, CHECKPOINTS, IRQ_BYTES };
  // the processor's carry, where a routine adds with what the one before it left
  P.c = 0;
  // P.io is one object for good, so that a routine may keep it: giving P a new set of chips (the
  // lockstep does) replaces its members
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  P.store = (a, v) => { if (IO.store) IO.store(a, v & 255); else M[a] = v & 255; };
  const shared = new Set(IRQ_BYTES);
  P.rb = a => { if (!shared.has(a)) throw new Error('not an interrupt\'s byte: $' + a.toString(16)); return IO.irqByte ? IO.irqByte(a) : M[a]; };
  P.peek = a => (shared.has(a) ? P.rb(a) : M[a]);
  // the interrupt flag, which the page's clock keeps
  P.sei = () => { if (IO.sei) IO.sei(); };
  P.cli = () => { if (IO.cli) IO.cli(); };
  // n cycles of the processor's time: the page's clock moves on by them. The lockstep has no use
  // for them.
  P.tick = n => { if (IO.tick) IO.tick(n); };
  P.jump = () => new JUMP();
  P.isJump = e => e instanceof JUMP;
  // a 16-bit number kept in two bytes, low first
  P.word = a => M[a] | M[(a + 1) & 0xFFFF] << 8;
  P.setWord = (a, v) => { M[a] = v & 255; M[(a + 1) & 0xFFFF] = (v >> 8) & 255; };
  // the byte a pointer in zero page reaches, y further on, in RAM and in colour RAM
  P.at = (p, y) => (P.word(p) + y) & 0xFFFF;
  P.colour = (p, y) => IO.colourRead(P.at(p, y) - 0xD800);
  P.setColour = (p, y, v) => IO.colourWrite(P.at(p, y) - 0xD800, v);
  P.col = (a, v) => IO.colourWrite(a - 0xD800, v);
  // decimal addition and subtraction of two BCD bytes, as the 6510's: [result, carry]
  P.bcdAdd = (a, b, c) => {
    let lo = (a & 15) + (b & 15) + c, hi = (a >> 4) + (b >> 4);
    if (lo > 9) { lo += 6; hi++; }
    if (hi > 9) hi += 6;
    return [(hi << 4 | lo & 15) & 255, hi > 15 ? 1 : 0];
  };
  P.bcdSub1 = a => (a & 15 ? a - 1 : a >> 4 ? a - 7 : 0x99);
  for (const name of Object.keys(G)) G[name](P);
  return P;
}
root.ArkanoidPort = { makePort, GEN, CHECKPOINTS, IRQ_BYTES };
})(typeof window !== 'undefined' ? window : globalThis);
