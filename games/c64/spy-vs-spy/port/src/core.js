// Spy vs Spy's port: P, the game's routines on the game's memory. Each group of routines is a file
// of its own that adds its functions to P (SpyGroups); this makes P and installs them.
//
// The conventions every routine keeps:
// - P.M is the game's 64 KB, read and written at the game's addresses, self-modified operands
//   included. The chips are reached through P.io (kit/c64/lockstep.js lists its functions).
// - T holds the addresses of the game's tables by the listing's labels (names.js, which
//   scripts/names.js writes from the listing), and V those of its variables, named below: a pair of
//   bytes, one for each spy, is V.name + x, x 0 for the white spy and 1 for the black.
// - A routine is P.<its listing label>, a function of what the game hands it in registers. One that
//   changes which spy X stands for returns it.
// - A routine that waits, or calls one that does, is a generator, called with yield*. It yields
//   { cp: a } where the game's program counter has reached a (CHECKPOINTS), with the cycles of a
//   busy wait as own, and a bare yield for a turn of a loop that polls the raster or the keys.
// - A game that ends (F5, both spies out, the options left alone, the plane gone) goes back to
//   new_game by a JMP from wherever it is: the port throws P.RESTART and P.main starts again.
// - The interrupt handler is a plain function. A byte it and the main program both write goes
//   through P.store in the main program, and one it writes and the main program reads through P.irq.
// - Four bytes that only save registers ($08, $09, $DF, $E0) and random's and delay's ($024D,
//   $024E) are not kept.
(function (root) {
'use strict';
const G = root.SpyGroups = root.SpyGroups || {};
const V = {
  stick: 0x02,                         // the pass's control byte: 0 where pressed, up down left right fire
  probe_x: 0x25, probe_z: 0x26,
  irq_half: 0x35, sfx_playing: 0x36, sfx_gate: 0x37, sfx_left: 0x38, sfx_control: 0x39,
  sprite_class: 0x3B, sprite_facing: 0x3D,
  spy: 0x41, other: 0x42,              // whose turn it is, and the other one
  front: 0x43, front_was: 0x44,        // the nearer spy in a shared room, $FF in rooms of their own
  fire: 0x23,                          // $80 let go, 1 on the pass it is pressed, 0 once used
  facing: 0x45,                        // 0-3, 4 and 5 climbing, 6 and up thrown by the spring or the guard
  seq_len: 0x47, seq_step: 0x49, seq_frames: 0x4B, seq_across: 0x4D, seq_height: 0x4F, seq_depth: 0x51,
  across: 0x53, height: 0x55, depth: 0x57, map_page: 0x59, room: 0x5B,
  clip_left: 0x5D, clip_right: 0x5F, clip_bottom: 0x61,
  standing: 0x63, walking: 0x65, sfx: 0x67, near: 0x69, doorway: 0x6B,
  swing_frame: 0x6D, hit_fade: 0x6F, swing_way: 0x71, hit_frame: 0x73, hit_time: 0x75, fight_facing: 0x77,
  items: 0x79, held: 0x7B, screen_x: 0x7D, screen_y: 0x7F,
  trapulator: 0x81, action: 0x83, traps: 0x85, wait: 0x87, step: 0x89, flash: 0x8B, arrow_wait: 0x8D,
  frames: 0x8F, seconds: 0x91, minutes: 0x93, penalty: 0x95, floor: 0x97, climbing: 0x99,
  to_x: 0x9B, to_y: 0x9C, to_z: 0x9D,  // where a step would take the spy
  box_top: 0xC1, box_bottom: 0xC3, box_left: 0xC5, box_right: 0xC7, frame: 0xC9, first_frame: 0xCF,
  row: 0xBE, col: 0xBF, at_x: 0xBF, at_z: 0xC0,
  drawn: 0xF3, recopy: 0xF4, trail_at: 0xF6, host: 0xF8,   // whose monitor shows both spies, or $FF
  stun: 0x20C, hits: 0x20E, item_room: 0x210, item_place: 0x215, in_case: 0x21A, frozen: 0x21F, slot: 0x221, item: 0x222,
  last_room: 0x225, upstairs: 0x226, bomb_room: 0x228, fuse: 0x22A, level: 0x22C, opt_level: 0x22D,
  players: 0x22E, opt_players: 0x22F, iq: 0x230, opt_iq: 0x231, show_airport: 0x232, opt_hide: 0x233,
  on_map: 0x237, exit_room: 0x243, guard: 0x244, stun_left: 0x246, rnd: 0x248, colour: 0x255, irq_mode: 0x257,
  clock_on: 0x25D, clock_out: 0x25F, finished: 0x261, keys: 0x282, sticks: 0x285, by_computer: 0x287, cpu_stick: 0x289, ahead: 0x28B,
  score_lo: 0x2BB, score_hi: 0x2BD, score_neg: 0x2BF, airport: 0x2C1, plane_x: 0x2C2, plane_y: 0x2C3,
  idle: 0xCFF5, demo_mode: 0xCFF7, demo_at: 0xCFFA, demo_page: 0xCFFC, demo_count: 0xCFFE,
  lines_lo: 0xEC00, lines_hi: 0xED00, back_hi: 0xEE00, mask: 0xEB00, mirrored: 0xE800, facing_now: 0xEA00,
};
const GEN = new Set(`
  main start_up new_game main_loop spy_turn read_spy_input spy_state_checks spy_out_of_time_or_hit map_or_trapulator spy_action
  spy_sinking spy_action_start spy_action_step action_end action_frame spy_walk spy_move walk_by_stick spy_anim_start spy_anim_step
  spy_climb_step spy_step_done door_or_ladder door_clip stand_frame walk_redraw store_position set_frame draw_turn search_target
  end_of_turn change_room enter_shared_room monitor_off show_map trapulator options_screen options_loop options_done
  escape_to_airport airport_scene airport_walk plane_takeoff delay delay_long seed_random wait_ntsc_sync setup_vectors
`.trim().split(/\s+/));
// Where the main program stops: the top of a pass, each busy wait's start and end, the read of the
// raster that seeds the random numbers, and each frame counted at the start-up
const PASS = 0x66DC, CHECKPOINTS = [PASS, 0x8DA5, 0x8DB9, 0x8DBA, 0x8DD5, 0x8DE1, 0x8E66];
// The bytes the interrupt writes and the main program reads, and the registers' four, which the
// sum of zero page behind the random seed takes in
const IRQ_BYTES = [0x67, 0x68, 0x8B, 0x8C, 0x8F, 0x90, 0x91, 0x92, 0x93, 0x94, 0x95, 0x96, 0x25D, 0x25E, 0x25F, 0x260, 0x282, 0x285, 0x286,
  0x08, 0x09, 0x0E, 0x10, 0xB6, 0xB7, 0xB8, 0xB9, 0xBA, 0xBB, 0xD1, 0xD9, 0xDB, 0xDF, 0xE0, 0xE5, 0xE6, 0xE7, 0xE8, 0xE9, ...Array.from({ length: 0x18 }, (_, i) => 0x29 + i)];
const RESTART = { restart: true };
function makePort(M, io) {
  const P = { M, GEN, CHECKPOINTS, IRQ_BYTES, RESTART, V, T: root.SpyNames, IRQS: { 0x8FA6: 'irq_handler' } };
  // P.io is one object for good, so that a routine may keep it: giving P a new set of chips (the
  // lockstep does) replaces its members
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  P.store = (a, v) => { if (IO.store) IO.store(a, v & 255); else M[a] = v & 255; };
  P.irq = a => (IO.irqByte ? IO.irqByte(a) : M[a]);
  P.sound = (x, n) => P.store(V.sfx + x, n);
  P.sei = () => { if (IO.sei) IO.sei(); };
  P.cli = () => { if (IO.cli) IO.cli(); };
  P.cpuPort = 0x37;
  P.tick = n => { if (IO.tick) IO.tick(n); };       // the processor's time, for the page's clock
  // work whose length varies, counted for the page's pacing (port/scripts/time-routines.js)
  P.N = {};
  P.count = (k, n = 1) => { P.N[k] = (P.N[k] || 0) + n; };
  P.wr = (a, v) => { if (a >= 0xD000 && a < 0xE000) IO.write(a, v & 255); else M[a] = v & 255; };
  P.ptr = a => M[a] | M[a + 1] << 8;
  P.setPtr = (a, v) => { M[a] = v & 255; M[a + 1] = v >> 8 & 255; };
  // a pointer pair of tables, low bytes and high, entry i, put in zero page at a
  P.point = (a, lo, hi, i) => { M[a] = M[lo + i]; M[a + 1] = M[hi + i]; };
  // the byte at a one up or down, and its new value
  P.inc = a => { M[a]++; return M[a]; };
  P.dec = a => { M[a]--; return M[a]; };
  // the address of a field of the room record at ($1B), or of the room beyond at ($1D): field is one
  // of the listing's tables of offsets, i the door's slot or the piece of furniture
  P.rec = (field, i = 0) => (P.ptr(0x1B) + M[field + i]) & 0xFFFF;
  P.rec2 = (field, i = 0) => (P.ptr(0x1D) + M[field + i]) & 0xFFFF;
  for (const name of Object.keys(G)) G[name](P);
  return P;
}
root.SpyPort = { makePort, GEN, CHECKPOINTS, IRQ_BYTES, PASS, V };
})(typeof window !== 'undefined' ? window : globalThis);
