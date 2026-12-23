// Qix's port: P, the game's routines on the game's memory. Each group of routines is a file of its
// own that adds its functions to P (QixGroups); this makes P and installs them.
//
// The conventions every routine keeps:
// - P.M is the game's 64 KB, read and written at the game's addresses, self-modified operands
//   included. The chips are reached through P.io (kit/c64/lockstep.js lists its functions).
// - A routine is P.<its listing label>, a function of what the game hands it in registers, and calls
//   the others through P, so that the page can charge each its time.
// - A routine that waits, or works for many frames, is a generator, called with yield*. It yields
//   where the game's program counter has reached a checkpoint (CHECKPOINTS):
//     { cp }                 and no more
//     { cp, line }           the end of a wait for that raster line; with after, for the next time it comes
//     { cp, until }          the end of a wait for something an interrupt does: until() is true
//     { cp, frames }         the end of a wait of so many frames
//   REST ({ cycles: 0 }) is a place in long work where the page's clock may stop, and a bare yield
//   a turn of a loop that watches several things at once.
// - A routine that leaves its callers (two PLAs and a JMP) throws P.jump(state), and P.main goes on
//   from there, as it does with the state each stretch of the main program returns.
// - A byte the interrupts write is read by the main program with P.irq and, where both write it,
//   written with P.store.
(function (root) {
'use strict';
const G = root.QixGroups = root.QixGroups || {};
const GEN = new Set(`
  main game_entry game_boot title_loop menu_start menu_draw_first menu_loop menu_timeout menu_fire game_start next_round round_start
  fill_done level_loop life_lost claim_wait claim_check level_end level_complete reload_alien next_level fatal_error
  new_game round_setup clear_play_memory clear_planes draw_border draw_border_solid draw_rect draw_rect_outer
  redraw_panel_edges redraw_panel_strips merge_strip switch_player rebuild_bitmap sound_off sound_off_quick wait_frames
  wait_bottom_sprites_off wait_frames_or_input sprites_reset after_claim fill_find_side fill_start split_test
  sparx_start_point sparx_start_find perimeter_walk round_intro demo_round_intro burst_replay marker_burst
  msg_game_over msg_get_ready msg_player draw_message_box clear_message_cells print_inline level_messages
  level_summary load_taito load_file msg_drive_error attract_demo demo_run demo_script demo_wait_frame demo_wait demo_line_done demo_round_vars demo_clear
  title_screen_setup show_title_picture show_menu_picture menu_colours menu_draw pause_wait
`.trim().split(/\s+/));
const CHECKPOINTS = [0x163B, 0x1654, 0x1666, 0x19CD, 0x1A89, 0x1C70, 0x8013, 0x8055, 0x805D, 0x808A, 0x8114, 0x8137, 0x8206, 0x87F1, 0x8A24, 0x8A73,
  0x8A81, 0x8A87, 0x8A9D, 0x8AA5, 0x8AAD, 0x8ABB, 0x8E08, 0x9058, 0xA709, 0xA7A7, 0xABCE, 0xC4B0];
const REST = { cycles: 0 };
class Jump { constructor(go, arg) { this.go = go; this.arg = arg; } }
// disk: the memory the game's ALIEN file fills, for the loads after a game and a demonstration
function makePort(M, io, disk) {
  const P = { M, GEN, CHECKPOINTS, REST, disk };
  // P.io is one object for good, so that a routine may keep it: giving P a new set of chips (the
  // lockstep does) replaces its members
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) if (k in v) delete IO[k]; Object.assign(IO, v); } });
  P.irq = a => (IO.irqByte ? IO.irqByte(a) : M[a]);
  P.store = (a, v) => { if (IO.store) IO.store(a, v & 255); else M[a] = v & 255; };
  P.sei = () => { if (IO.sei) IO.sei(); };
  P.cli = () => { if (IO.cli) IO.cli(); };
  P.jump = (go, arg) => new Jump(go, arg);
  P.isJump = e => e instanceof Jump;
  P.tick = n => { if (IO.tick) IO.tick(n); };       // cycles an interrupt handler counts as it goes
  P.word = a => M[a] | M[(a + 1) & 0xFFFF] << 8;
  P.setWord = (a, v) => { M[a] = v & 255; M[(a + 1) & 0xFFFF] = (v >> 8) & 255; };
  P.addWord = (a, n) => P.setWord(a, P.word(a) + n);
  for (const name of Object.keys(G)) G[name](P);
  // the main program: each state runs to the place the game jumps from and names the next
  P.main = function* () {
    let go = 'game_entry', arg;
    for (;;) {
      let next;
      try { next = yield* P[go](arg); } catch (e) { if (!P.isJump(e)) throw e; next = [e.go, e.arg]; }
      [go, arg] = Array.isArray(next) ? next : [next, undefined];
    }
  };
  return P;
}
root.QixPort = { makePort, GEN, CHECKPOINTS };
})(typeof window !== 'undefined' ? window : globalThis);
