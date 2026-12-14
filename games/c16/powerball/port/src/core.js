// Powerball's port: P, the game's routines on the game's memory. Each group of routines is a file
// of its own that adds its functions to P (PowerGroups); this makes P and installs them.
//
// The conventions every routine keeps:
// - P.M is the game's memory, the C16's 16 KB at $0000-$3FFF of a Uint8Array(65536), read and
//   written at the game's addresses: the play screen ($0800 colours, $0C00 characters), the ball's,
//   the missile's and the meanie's pictures in page 3, the characters the game redraws, the panel's
//   digits, and the operands the game changes as it runs (the map reader's at $1112, the four band
//   reads' at $1178, the sound routines' JSRs at $10DE, $10EE, $11A3 and $11B2), which the port
//   reads where the game's code has them. So do the operands Plus/4 World's pokes change (cheats.md):
//   the level the map starts at ($2C61-$2C6E), the time a ball starts with ($2EE3), and the RTS at
//   lose_life ($21AD).
// - P.io is TED and the keyboard: read(a) and write(a, v) for $FD30 and $FF00-$FF3F, irqByte(a),
//   sei() and cli() (kit/c16/lockstep.js lists them). A DEC of $FF11 reads it and writes the old
//   value back before the new one, as the 7501 does: P.rmw.
// - A routine is P.<its listing label>(r): r holds the registers it is entered with ({ a, x, y }),
//   and it returns the registers and flags its callers read ({ a, y, n, z }).
// - A routine that waits, or calls one that does, is a generator, called with yield*: it yields
//   P.POLL at each turn of a loop that polls a byte the interrupt changes, and { cp: a } at the
//   checkpoints test/lockstep.js lists, as kit/c16/lockstep.js describes. P.GEN lists them.
// - The game moves between its stages with JMPs: new_game runs into start_level, the main loop
//   jumps to ball_lost, game_over jumps to new_game or continue_game. The port's stage routines
//   return the name of the stage the game goes to next instead, and program runs it, so a long
//   game does not grow the port's stack.
// - Bytes the interrupt writes that the main program reads are read there through B(a),
//   P.irqByte: on the page that is M[a]; in the lockstep it is what the game's code read there
//   (P.IRQ_BYTES). Every read the main program makes of them goes through it, in the game's order.
// - A read through a pointer the game builds from its data (a block's tile, the map) goes through
//   P.rd, which sees what the 7501 sees there: the RAM repeated every 16 KB below $8000, and from
//   $8000 the BASIC and KERNAL ROMs, of which the port keeps only the bytes the game reads after
//   the map's last level (ROM_BYTES, below).
// - N would count the work inside routines whose length varies, for the page's pacing
//   (runtime.js); every routine here does the same work at each call, so the calls are enough.
(function (root) {
'use strict';
const G = root.PowerGroups = root.PowerGroups || {};
const POLL = Object.freeze({ poll: true });

// The game's zero page, page 3 and tables, by the listing's names.
const Z = Object.freeze({
  joy_dx: 0x02, joy_dy: 0x03, joy_fire: 0x04, key_esc: 0x05, key_space: 0x06, scroll_request: 0x07, fine_scroll: 0x08,
  tile_byte_index: 0x09, temp_ptr: 0x0A, cell_ptr: 0x0C, events_ptr: 0x0E, top_split_flag: 0x10, frame_flag: 0x11,
  ball_col: 0x12, ball_row: 0x13, play_state: 0x14, ball_x_shift: 0x15, ball_y_shift: 0x16, freeze_request: 0x17,
  start_request: 0x18, voice1_effect: 0x19, voice2_effect: 0x1A, ball_dy: 0x1B, ball_dx: 0x1C, step_count: 0x1D,
  shape_ptr: 0x1E, ball_char_ptr: 0x20, voice1_pitch: 0x22, voice2_count: 0x23, noise_step: 0x24, fall_gravity: 0x25,
  death_flag: 0x26, chalice_flag: 0x27, ball_screen_ptr: 0x28, gravity_tick: 0x2A, big_bounce: 0x2B, repeat_count: 0x2C,
  lives: 0x2D, level_cols: 0x2E, riser_col: 0x2F, riser_row: 0x30, riser_line: 0x31, sinker_col: 0x32, sinker_row: 0x33,
  sinker_line: 0x34, riser_on: 0x35, sinker_on: 0x36, mask_temp: 0x37, object_col: 0x38, object_row: 0x39,
  object_cell_ptr: 0x3A, faller_col: 0x3C, faller_row: 0x3D, faller_line: 0x3E, faller_on: 0x3F, missile_on: 0x40,
  missile_col: 0x41, missile_row: 0x42, missile_shift: 0x43, missile_new: 0x44, object_char: 0x45, object_gfx_ptr: 0x46,
  object_bg_ptr: 0x48, object_char_ptr: 0x4A, object_mask_temp: 0x4C, meanie_on: 0x4D, meanie_col: 0x4E, meanie_row: 0x4F,
  meanie_shift: 0x50, meanie_drop_line: 0x51, meanie_falling: 0x52, meanie_new: 0x53, timer_frames: 0x54,
  chalice_taken: 0x55, score_frames: 0x56, landing_ptr: 0x58, cheat_on: 0x6A,
});
const T = Object.freeze({
  ball_shape: 0x0333, ball_under: 0x037B, missile_shape: 0x0384, missile_under: 0x03A4, meanie_shape: 0x03A8,
  meanie_under: 0x03F0, vector: 0x0314, play_colours: 0x0800, play_screen: 0x0C00, saved_play_area: 0x05F5,
  map_read_ptr: 0x1112, band_tile: [0x1178, 0x117E, 0x1184, 0x118A], band_operand_lo: 0x11C6, tile_ptr_lo: 0x11CA,
  tile_ptr_hi: 0x1202, band_row_offsets: 0x123A, ball_bitmap: 0x1471, jingle_notes: 0x1650, jingle_lengths: 0x1656,
  sound_table_base: 0x11B4, game_over_block_char: 0x18D0, riser_chars: 0x1AB0, sinker_chars: 0x1AC0,
  faller_chars: 0x1BA0, ball_cell_offsets: 0x2091, score_digits: 0x2772, life_icons_top: 0x277E, timer_digits: 0x2791,
  timer_tens: 0x2792, timer_units: 0x2793, life_icons_bottom: 0x27A6, platform_gfx: 0x227F, faller_gfx: 0x27E8,
  missile_gfx: 0x294C, meanie_gfx: 0x2991, cells_below_meanie: 0x2B5D, row_addr_hi: 0x2399, row_addr_lo: 0x23B0,
  right_side_cells: 0x1799, left_side_cells: 0x179C, game_over_letters: 0x2D0F, explosion_gfx: 0x2F9A,
  map_start: 0x2C60, full_time: 0x2EE3, lose_life: 0x21AD,
});

// The routines that are generators: those whose code can reach a wait, a poll or a checkpoint.
const GEN = new Set(['program', 'start_game', 'new_game', 'start_level', 'resume_play', 'main_loop', 'ball_lost',
  'restart_ball', 'game_over', 'continue_game', 'pause_and_clear_edges', 'check_pause', 'scroll_in_screen',
  'start_ball_for_level', 'reset_ball_for_level', 'reset_ball', 'start_play', 'restart_ball_with_time',
  'prepare_landing_search', 'lose_ball', 'play_noise_and_wait', 'level_bonus', 'shift_map_one_char',
  'save_play_area_show_game_over']);
// Bytes the interrupt writes that the main program reads.
const IRQ_BYTES = [Z.joy_dx, Z.joy_dy, Z.joy_fire, Z.key_esc, Z.key_space, Z.scroll_request, Z.top_split_flag,
  Z.frame_flag, Z.freeze_request, Z.start_request, Z.voice1_effect, Z.voice2_effect, Z.death_flag, Z.level_cols];

// The bytes of the BASIC ROM that the game reads once the map has run past its last level: block
// 255, which the events then read as a map give again and again, has its tile at $A514 (its
// pointer is made of $12C9 and $1301, bytes of the game's code), and the nine bytes there are
// drawn as its column. From BASIC 3.5, ROM 318006-01, as plus4emu 1.2.11 has it (p4_basic.rom,
// offset $2514). The game reads no other byte of a ROM in the lockstep's sessions
// (test/lockstep.js).
const ROM_BYTES = Object.freeze({ 0xA514: 0x79, 0xA515: 0xA8, 0xA516: 0xA5, 0xA517: 0x85, 0xA518: 0x62,
  0xA519: 0xE8, 0xA51A: 0xB0, 0xA51B: 0x04, 0xA51C: 0x10 });
// The bytes of RAM below the game that the loader leaves and the game reads before writing them,
// as plus4emu has them at the hand-over: voice1_pitch, which the first beep plays before
// level_bonus has set it; gravity_tick and big_bounce, read at the first bounce; timer_frames and
// score_frames, counted down from the first pass. So the first unit of the timer is 76 frames
// long, not 48, and the first point comes after 256 frames.
const LOADER_RAM = Object.freeze([[0x22, [0x03]], [0x2A, [0x00, 0x01]], [0x54, [0x4C]], [0x56, [0x00]]]);
// TED's registers $FF00-$FF1F as the loader leaves them at the hand-over, read in plus4emu: the
// game sets only some of them, and keeps the rest (the display's $FF06, the timers).
const LOADER_TED = Object.freeze([0xCF, 0x11, 0x71, 0x9E, 0xFA, 0x18, 0x1B, 0x08, 0xFF, 0x7D, 0xA2, 0xA1, 0xFC, 0x00,
  0x00, 0x00, 0x7C, 0x00, 0xC4, 0xD1, 0x0F, 0x81, 0xDB, 0xF5, 0xF7, 0x80, 0xFD, 0xE0, 0xFE, 0x64, 0xC8, 0xE0]);

function makePort(M, io, opts = {}) {
  const P = { M, Z, T, POLL, GEN, IRQ_BYTES };
  // P.io is one object for good, so that a routine may keep it: giving P a new set of chips (the
  // lockstep does) replaces its members
  const IO = Object.assign({}, io);
  Object.defineProperty(P, 'io', { enumerable: true, get: () => IO,
    set: v => { for (const k of Object.keys(IO)) delete IO[k]; Object.assign(IO, v); } });
  P.irqByte = a => (IO.irqByte ? IO.irqByte(a) : M[a]);
  P.rmw = (a, f) => { const v = IO.read(a); IO.write(a, v); const w = f(v) & 0xFF; IO.write(a, w); return w; };
  // what the 7501 reads at a: the RAM below $8000, repeated; the ROMs above, as far as kept; the
  // chips at $FD00-$FF3F
  P.rd = a => {
    a &= 0xFFFF;
    if (a < 0x8000) return M[a & 0x3FFF];
    if (a >= 0xFD00 && a < 0xFF40) return IO.read(a);
    const v = ROM_BYTES[a];
    return v === undefined ? 0 : v;
  };
  // the address a pointer in zero page at z gives with Y added, as (z),y gives it
  P.ind = (z, y) => ((M[z] | M[(z + 1) & 0xFF] << 8) + y) & 0xFFFF;
  // a write through a pointer: the RAM it reaches
  P.wr = (a, v) => {
    a &= 0xFFFF;
    if ((a >= 0xFF00 && a < 0xFF40) || a === 0xFD30) IO.write(a, v & 0xFF);
    else if (a < 0xFD00 || a >= 0xFF40) M[a & 0x3FFF] = v & 0xFF;
  };
  P.N = {};
  for (const name of Object.keys(G)) G[name](P);
  return P;
}
root.PowerPort = { makePort, POLL, GEN, IRQ_BYTES, ROM_BYTES, LOADER_RAM, LOADER_TED, Z, T };
})(typeof window !== 'undefined' ? window : globalThis);
