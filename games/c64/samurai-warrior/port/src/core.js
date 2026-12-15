// Samurai Warrior's port: P, the game's routines on the game's memory. Each group of routines is a
// file of its own (g-*.js) that adds its functions to P (SWGroups); this makes P and installs them.
// The names of the game's variables and tables are the listing's (SWNames, port/src/names.js).
//
// The conventions every routine keeps:
// - P.M is the game's 64 KB, read and written at the game's addresses, self-modified operands
//   included. The game runs with the processor port at $35 (RAM but for the chips at $D000-$DFFF);
//   tileset_load switches the chips out ($30) to reach the tile set kept under them. P.rd and P.wr
//   follow the port as M[1] holds it; a routine that only ever touches RAM, or only ever the
//   chips, uses M or P.io (kit/c64/lockstep.js lists its functions) directly.
// - A routine is P.<its listing label>(r): r holds the registers it is entered with ({ a, x, y,
//   c }, those it reads), and it returns the registers it leaves ({ a, x, y }, and c, z, n or v
//   where a caller reads them). That is the kit's standIn's form, so the game's own code can stand
//   in for any routine not yet written (in the tests only), and a routine of one group calls
//   another's as P.x. A local label a caller enters on its own (a JSR or JMP to it) is a routine
//   too, under its listing name.
// - A routine that waits (for the frame count, for a raster line, for a key), or calls one that
//   does, is a generator: it yields where time passes, as kit/c64/lockstep.js describes (a bare
//   yield for each turn of a loop that polls what the interrupt or the keyboard changes, { cp: a }
//   at a checkpoint), and is called with yield*. GEN lists them, and P.CHECKPOINTS the places the
//   main program yields, which each group adds to.
// - The game leaves a routine for another by a jump that resets the stack (LDX #$FF, TXS): a new
//   area (area_enter), the end of a game (game_over) and the title (game_restart). The port throws
//   P.jump(name) there, which unwinds to P.main, and P.main goes on with the routine named, a
//   generator that returns the name of the one it goes to next.
// - The interrupts (the title's raster interrupt; in play the raster chain, CIA 1's timers as IRQs
//   and CIA 2's as NMIs, which move the four sprite pairs down the screen) are plain functions,
//   each run whole when the lockstep or the page's clock calls it.
// - A byte an interrupt writes and the main program reads in the middle of a stretch is read
//   through P.B(a) (or P.irqByte(a)) wherever the main program reads it: on the page that is M[a];
//   in the lockstep it is what the game's code read there. Each group lists the bytes it reads so
//   in SWIrqBytes when it loads.
(function (root) {
'use strict';
const G = root.SWGroups = root.SWGroups || {};
// The routines that wait, or call one that does: the main program's flow, the title and its menu,
// the pause and the waits for keys, the name entered for a high score, and the figures' steps,
// since a script's turn (cmd_face) waits for raster line $B3, and a message (cmd_say, message_show),
// whose colours are copied a byte to a checkpoint, as the interrupt's colour scroll may come between.
const GEN = new Set(`
  main cold_start defaults_set game_restart area_enter main_loop game_over keys_check game_pause
  keys_released_wait title_menu frames3_wait title_irq_install screen_init hiscore_enter name_enter
  figure_step command_call cmd_face cmd_say message_show message_colours_save
`.trim().split(/\s+/));
const JUMP = function Jump(go) { this.go = go; };
function makePort(M, io, opts = {}) {
  const IRQ_BYTES = Array.from(new Set(root.SWIrqBytes || [])).sort((a, b) => a - b);
  const IRQ_SET = new Set(IRQ_BYTES);
  const IRQ_MAP = new Uint8Array(65536);
  for (const a of IRQ_BYTES) IRQ_MAP[a] = 1;
  const P = { M, GEN, CHECKPOINTS: [], inIrq: 0, IRQ_BYTES };
  // The main program's work whose length varies, counted for the page's pacing; the interrupts' own
  // in P.NI.
  P.N = {};
  P.NI = {};
  // P.io is one object for good, so that a routine may keep it (const io = P.io): giving P a new
  // set of chips (the lockstep does) replaces its members
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  P.irqByte = a => (IO.irqByte && !P.inIrq && IRQ_SET.has(a) ? IO.irqByte(a) : M[a]);
  Object.defineProperty(P, 'IRQ_SET', { value: IRQ_SET });
  // A read of a variable: through P.irqByte when it is one of the interrupt's bytes, from M
  // otherwise. The port reads each of those bytes as often as the game's code does, and in the same
  // order, since the lockstep hands out the game's reads one at a time.
  P.B = a => (IRQ_MAP[a] && IO.irqByte && !P.inIrq ? IO.irqByte(a) : M[a]);
  // A write the lockstep follows, for a byte the main program may give the value an interrupt left
  // there (kit/c64/lockstep.js, store); on the page M[a] = v.
  P.store = (a, v) => { if (IO.store && !P.inIrq) IO.store(a, v & 255); else M[a] = v & 255; };
  // The processor's interrupt flag, which the page's clock needs (an SEI holds the interrupts off
  // until the CLI) and the lockstep does not: the game's machine keeps its own
  P.sei = () => { if (IO.sei) IO.sei(); };
  P.cli = () => { if (IO.cli) IO.cli(); };
  // A turn of a routine's work counted for the page's pacing, in the main program's P.N or the
  // interrupt's P.NI
  P.count = (k, n = 1) => { const c = P.inIrq ? P.NI : P.N; c[k] = (c[k] || 0) + n; };
  // A checkpoint of the main program
  Object.defineProperty(P, 'cp', { value: function* (a) { yield { cp: a }; } });
  // A jump to another part of the game that resets the stack, out of every routine between
  P.jump = go => new JUMP(go);
  P.isJump = e => e instanceof JUMP;
  // The chips at $D000-$DFFF when the processor port shows them, RAM under them otherwise.
  const chips = () => (M[1] & 3) !== 0 && (M[1] & 4) !== 0;
  P.rd = a => (a >= 0xD000 && a < 0xE000 && chips() ? IO.read(a) : M[a]);
  P.wr = (a, v) => { if (a >= 0xD000 && a < 0xE000 && chips()) IO.write(a, v & 255); else M[a] = v & 255; };
  // A pointer in zero page plus Y, as (zp),Y reads it.
  P.ind = (zp, y = 0) => ((M[zp] | M[(zp + 1) & 255] << 8) + y) & 0xFFFF;
  // ADC and SBC in decimal mode, as the 6502 does them for valid decimal digits: { v, c }
  P.adcD = (a, b, c) => {
    let lo = (a & 15) + (b & 15) + c, hi = (a >> 4) + (b >> 4);
    if (lo > 9) { lo += 6; hi++; }
    if (hi > 9) hi += 6;
    return { v: ((hi << 4) | (lo & 15)) & 255, c: hi > 15 ? 1 : 0 };
  };
  P.sbcD = (a, b, c) => {
    let lo = (a & 15) - (b & 15) - (1 - c), hi = (a >> 4) - (b >> 4);
    if (lo < 0) { lo -= 6; hi--; }
    const cOut = hi < 0 ? 0 : 1;
    if (hi < 0) hi -= 6;
    return { v: ((hi << 4) | (lo & 15)) & 255, c: cOut };
  };
  const only = opts.only || null;
  for (const name of Object.keys(G)) if (!only || only.includes(name)) G[name](P);
  if (opts.standIn) opts.standIn(P);
  return P;
}
root.SWPort = { makePort, GEN, get IRQ_BYTES() { return Array.from(new Set(root.SWIrqBytes || [])).sort((a, b) => a - b); } };
})(typeof window !== 'undefined' ? window : globalThis);
