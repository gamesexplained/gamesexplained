/* anc-port */
// Ancipital, ported routine by routine from the listing (listing.json), for the Play tab, the Map
// and Graphics tabs, and test_play.js, which runs it beside the game's own code in the kit's
// lockstep (kit/c64/lockstep.js). The port runs on the game's 64 KB (M) and keeps every variable
// where the game keeps it: the zero page at $02-$43, the object tables after the interrupt handler
// ($40E4-$412D), the wave tables from $4F5F, the map's walls at $C200-$C3F3, the screen at $0400,
// where the score, the clock and the strength bar are kept, and the character set at $2000, whose
// opening characters the portals roll. What it does not keep are the processor's registers and the
// stack, except where a routine hands a register on: those are arguments and results here.
//
// AncipitalPort.create(M) gives P; P.io is the chips, set by the lockstep or the page: read(a) and
// write(a, v) by address at $D000-$DFFF, and irqByte(a), a byte the interrupt writes as the main
// program reads it (on a page, M[a]). P.program() is the whole program from the hand-over at
// copy_and_start ($B800) as a generator. It yields { cp: a } where the game's code reaches a
// (P.CHECKPOINTS), { cycles: n } for the game's busy loops, which do nothing but take time, and a
// bare yield at each turn of a loop that waits for a key. P.I is the processor's interrupt mask as
// the game sets it with SEI and CLI. P.irqs holds the game's one interrupt handler, frame_interrupt
// ($4084), which ends in the KERNAL's own at $EA31: AncipitalPort.kernal stands in for that one, here
// and on test_play.js's machine, which has no ROM, and so does AncipitalPort.scnkey for the
// keyboard scan the help screen calls at $FF9F. Each handler returns the cycles the KERNAL's code
// takes, which the page's clock charges.
//
// make_room_rhythm reads five bytes of the KERNAL ROM. The page keeps the 104 it can read,
// $E000-$E067 of the KERNAL 901227-03 (KERNAL_E000), the third revision of the C64's KERNAL, as
// VICE ships it; the 901227-01 and -02 revisions hold the same bytes there.
globalThis.AncipitalPort = (function () {
  'use strict';
  /* labels */
  const sprite_mc_bits = 0x0002, sprite_wide_bits = 0x0003, sprite_tall_bits = 0x0004;
  const sprite_on_bits = 0x0005, cell_column = 0x0006, cell_row = 0x0007, cell_colour = 0x0008;
  const cell_char = 0x0009, cell_pointer_lo = 0x000A, cell_pointer_hi = 0x000B, turn_delay = 0x000C;
  const stick_value = 0x000D, ground_state = 0x000E, drift_x = 0x000F, drift_y = 0x0010;
  const drift_decay = 0x0011, walk_anim_wait = 0x0012, turn_frames = 0x0013, sprite_bg_hits = 0x0014;
  const sprite_hits = 0x0015, saved_index = 0x0016, room_number = 0x0017, opening_count = 0x0018;
  const opening_char = 0x0019, leave_flag = 0x001A, fade_volume = 0x001B, wall_request = 0x001C;
  const west_count = 0x001D, north_count = 0x001E, snare_bits = 0x001F, bass_bits = 0x0022;
  const drum_wait = 0x0023, drum_step = 0x0024, drum_bar = 0x0025, creature_divider = 0x0027;
  const landed_bits = 0x0028, wall_direction = 0x0029, touched_bits = 0x002A, shot_permit = 0x002B;
  const fire_wait = 0x002C, hit_bits = 0x002D, hitting_shots = 0x002E, lock_nibble = 0x002F;
  const bar_column = 0x0030, data_pointer_lo = 0x0031, data_pointer_hi = 0x0032;
  const copy_pointer_lo = 0x0033, copy_pointer_hi = 0x0034, copy_count = 0x0035, goats_done = 0x0038;
  const drain_wait = 0x0039, probe_slot = 0x0040, help_pointer_lo = 0x0042, help_pointer_hi = 0x0043;
  const kernal_last_key = 0x00C5, screen_row_lo = 0x0340, screen_row_hi = 0x0360;
  const glyph_left_opening = 0x2210, glyph_right_opening = 0x2218, glyph_top_opening = 0x2220;
  const top_opening_rows = 0x2221, bottom_opening_base = 0x2226, top_opening_last_row = 0x2227;
  const glyph_bottom_opening = 0x2228, bottom_opening_last_row = 0x222F, nmi_return = 0x4045;
  const object_x = 0x40E4, slot1_x = 0x40E5, walker_x = 0x40E6, object_y = 0x40EC, slot1_y = 0x40ED;
  const walker_y = 0x40EE, object_wide = 0x40F4, object_tall = 0x40FC, object_multicolour = 0x4104;
  const object_falls = 0x410C, object_bit = 0x4114, object_on = 0x411C, slot1_on = 0x411D;
  const walker_on = 0x411E, object_gravity = 0x4124, shake_x = 0x412C, shake_y = 0x412D;
  const random_index = 0x41A3, object_contact = 0x4462, probe_column_offset = 0x446A;
  const probe_row_offset = 0x4472, fall_speed = 0x447A, spare_speed = 0x4482, fall_delay = 0x448A;
  const contact_mask = 0x4492, fall_old_x = 0x449A, fall_old_y = 0x449B, max_fall_speed = 0x4599;
  const stick_away = 0x45A1, stick_walk_up = 0x45A5, stick_walk_down = 0x45A9;
  const stick_walk_left = 0x45AD, stick_walk_right = 0x45B1, gravity_by_stick = 0x46F2;
  const player_frames = 0x4733, player_frames_plus1 = 0x4734, player_frame_sets = 0x4763;
  const walk_phase = 0x47BE, walk_facing = 0x47BF, half_step = 0x47C0, death_phase = 0x47C1;
  const death_sweep_delay = 0x47FC, piece_dx = 0x4991, piece_dy = 0x4999, piece_frame = 0x49A1;
  const explosion_frames = 0x49A9, explosion_colours = 0x49B5, explosion_period = 0x49C1;
  const explosion_step = 0x49C2, explosion_wait = 0x49C3, strength_colours = 0x4B47;
  const opening_chars = 0x4B57, burst_dx = 0x4C14, burst_dy = 0x4C1C, room_step = 0x4C24;
  const west_step = 0x4C28, north_step = 0x4C2C, frame_counter = 0x4D17, arrival_x = 0x4D92;
  const arrival_y = 0x4D96, saved_player_y = 0x4D9A, map_cell_room = 0x4D9B, map_cell_index = 0x4D9C;
  const minimap_columns = 0x4DCA, minimap_rows = 0x4DD3, minimap_offsets = 0x4DDC;
  const start_room_byte = 0x4DE0, start_lives_byte = 0x4DE2, minimap_west_offsets = 0x4DE5;
  const snare_bars = 0x4ED2, snare_bar_2 = 0x4ED3, snare_bar_3 = 0x4ED4, snare_bar_4 = 0x4ED5;
  const bass_bars = 0x4ED6, bass_bar_2 = 0x4ED7, bass_bar_3 = 0x4ED8, bass_bar_4 = 0x4ED9;
  const fall_delay_reload = 0x4F21, player_frame_base = 0x4F31, lives_label = 0x4F5A;
  const type_gravity = 0x4F5F, type_item = 0x4F67, type_lands = 0x4F6F, type_first_frame = 0x4F77;
  const type_last_frame = 0x4F7F, type_bounce_frames = 0x4F87, type_lifetime = 0x4F8F;
  const type_when_shot = 0x4F97, type_when_touched = 0x4F9F, type_speed_x = 0x4FA7;
  const type_speed_y = 0x4FAF, type_after_life = 0x4FB7, type_after_landing = 0x4FBF;
  const type_first_slot = 0x4FC7, type_score = 0x4FCF, type_colour = 0x4FD7;
  const type_spawn_period = 0x4FDF, type_start_x = 0x4FE7, type_start_y = 0x4FEF;
  const type_fall_delay = 0x4FF7, slot_life = 0x4FFF, type_spawn_timer = 0x5007;
  const slot_shot_flag = 0x500F, slot_type = 0x5017, slot_frame_way = 0x501F, slot_dx = 0x5027;
  const slot_dy = 0x502F, slot_after_life = 0x5037, item_flags = 0x503F, goat_item_flags = 0x5047;
  const spare_flag = 0x504F, speck_column = 0x531F, speck_row = 0x5327, speck_speed = 0x532F;
  const speck_phase = 0x5337, stick_masks = 0x5693, stick_across_left = 0x569E;
  const stick_across_right = 0x56A2, start_y_copy = 0x575C, start_x_copy = 0x575D;
  const panel_row_0 = 0x5899, panel_row_1 = 0x58B9, bar_colour = 0x58D9, cycle_index = 0x58DA;
  const cycle_wait = 0x58DB, cycle_colours = 0x58DC, zap_step = 0x59E0, player_flash = 0x5A25;
  const goat_letter_base = 0x5A55, flash_colour = 0x5A7A, bomb_bursts = 0x5A88, flash_wait = 0x5A98;
  const flash_count = 0x5A99, unpack_source_lo = 0x5A9D, unpack_source_hi = 0x5A9E;
  const unpack_next_lo = 0x5AAF, unpack_next_hi = 0x5AB0, unpack_dest_lo = 0x5ABF;
  const unpack_dest_hi = 0x5AC0, wait_line = 0x5D2C, clock_wait = 0x5D68, frozen_flag = 0x5E56;
  const difficulty = 0x5E57, drain_rate = 0x5E58, drain_count = 0x5E59, drain_rates = 0x5E5A;
  const goats_found = 0x5E5E, lives = 0x5E6A, drums_off = 0x5FF7, sprite_row_bytes = 0xB80F;
  const room_data_lo = 0xC000, room_data_hi = 0xC064, wall_top = 0xC200, twin_top_below = 0xC20A;
  const lock_a_top_44 = 0xC22C, lock_d_top_72 = 0xC248, lock_b_top_76 = 0xC24C, wall_left = 0xC264;
  const twin_left_right = 0xC265, lock_9_left_4 = 0xC268, lock_9_left_14 = 0xC272;
  const lock_9_left_24 = 0xC27C, lock_9_left_34 = 0xC286, lock_c_left_42 = 0xC28E;
  const lock_e_left_48 = 0xC294, lock_e_left_58 = 0xC29E, lock_e_left_68 = 0xC2A8;
  const lock_f_left_69 = 0xC2A9, twin_right_left = 0xC2C7, wall_right = 0xC2C8;
  const lock_9_right_3 = 0xC2CB, lock_9_right_13 = 0xC2D5, lock_9_right_23 = 0xC2DF;
  const lock_9_right_33 = 0xC2E9, lock_c_right_41 = 0xC2F1, lock_e_right_47 = 0xC2F7;
  const lock_e_right_57 = 0xC301, lock_e_right_67 = 0xC30B, lock_f_right_68 = 0xC30C;
  const twin_bottom_above = 0xC322, wall_bottom = 0xC32C, lock_a_bottom_34 = 0xC34E;
  const lock_d_bottom_62 = 0xC36A, lock_b_bottom_66 = 0xC36E, room_clock = 0xC390, logo_row_1 = 0xC84F;
  const logo_row_2 = 0xC85F, press_fire_text = 0xC8A2, strobo_text = 0xC8B6, difficulty_text = 0xC8CA;
  const easy_copy_base = 0xC9A0, hard_copy_base = 0xC9A4, title_room = 0xC9A9, strobe_off = 0xC9AA;
  const walker_way = 0xCA56, walker_step = 0xCA57, game_over_line_1 = 0xCA7F;
  const game_over_line_2 = 0xCA93, game_over_line_3 = 0xCAA7, sweep_pitch = 0xCAFE;
  const game_running = 0xCAFF, demo_time = 0xCB00, demo_rooms = 0xCB87, won_line_1 = 0xCBD7;
  const won_line_2 = 0xCBEB, won_line_3 = 0xCBFF, arpeggio_offset = 0xCC91, won_final_line = 0xCC92;
  const arpeggio_lo = 0xCCA5, arpeggio_hi = 0xCCAA, best_game_text = 0xCCB0, best_score = 0xCCC1;
  const best_hundreds = 0xCCCD, best_rooms = 0xCCCE, best_rooms_units = 0xCCCF;
  const copyright_text = 0xCCD2, created_by_text = 0xCCF6;
  /* end labels */

  const KERNAL_E000 = [0x85, 0x56, 0x20, 0x0F, 0xBC, 0xA5, 0x61, 0xC9, 0x88, 0x90, 0x03, 0x20, 0xD4, 0xBA, 0x20, 0xCC, 0xBC, 0xA5, 0x07, 0x18, 0x69, 0x81, 0xF0, 0xF3, 0x38, 0xE9, 0x01, 0x48, 0xA2, 0x05, 0xB5, 0x69, 0xB4, 0x61, 0x95, 0x61, 0x94, 0x69, 0xCA, 0x10, 0xF5, 0xA5, 0x56, 0x85, 0x70, 0x20, 0x53, 0xB8, 0x20, 0xB4, 0xBF, 0xA9, 0xC4, 0xA0, 0xBF, 0x20, 0x59, 0xE0, 0xA9, 0x00, 0x85, 0x6F, 0x68, 0x20, 0xB9, 0xBA, 0x60, 0x85, 0x71, 0x84, 0x72, 0x20, 0xCA, 0xBB, 0xA9, 0x57, 0x20, 0x28, 0xBA, 0x20, 0x5D, 0xE0, 0xA9, 0x57, 0xA0, 0x00, 0x4C, 0x28, 0xBA, 0x85, 0x71, 0x84, 0x72, 0x20, 0xC7, 0xBB, 0xB1, 0x71, 0x85, 0x67, 0xA4, 0x71, 0xC8, 0x98];

  // the four modifier keys, which the KERNAL's scan keeps out of $C5: left SHIFT, right SHIFT, CTRL, C=
  const MODIFIER = new Set([0x0F, 0x34, 0x3A, 0x3D]);

  // SCNKEY ($EA87, and $FF9F's jump to it), as far as the game reads it: every row of the keyboard
  // in turn, the last key found held that is not a modifier, in $C5 and $CB, or 64 for none. It
  // leaves CIA 1's port A at $7F, row 7. Returns the cycles it takes.
  function scnkey(rd, wr) {
    let key = 0x40, held = 0;
    wr(0xDC00, 0);
    if (rd(0xDC01) !== 0xFF) {
      for (let row = 0; row < 8; row++) {
        wr(0xDC00, ~(1 << row) & 255);
        const cols = rd(0xDC01);
        for (let col = 0; col < 8; col++) {
          if (cols & (1 << col)) continue;
          held++;
          if (!MODIFIER.has(row * 8 + col)) key = row * 8 + col;
        }
      }
      wr(0xDC00, 0xFF);
      if (!(rd(0xDC01) & 1)) { key = 0x40; held++; }
    }
    wr(0xCB, key); wr(0xC5, key);
    wr(0xDC00, 0x7F);
    return held ? 1400 + 21 * held : 100;
  }

  // The KERNAL's interrupt handler at $EA31, as far as the game reads it: the jiffy clock at
  // $A0-$A2, the STOP key's row in $91, the keyboard scan, and CIA 1's acknowledgement.
  function kernal(rd, wr) {
    const lo = (rd(0xA2) + 1) & 255, mid = lo ? rd(0xA1) : (rd(0xA1) + 1) & 255, hi = lo || mid ? rd(0xA0) : (rd(0xA0) + 1) & 255;
    wr(0xA2, lo);
    if (!lo) { wr(0xA1, mid); if (!mid) wr(0xA0, hi); }
    if ((hi << 16 | mid << 8 | lo) >= 0x4F1A01) { wr(0xA0, 0); wr(0xA1, 0); wr(0xA2, 0); }
    const a = rd(0xDC01);
    let cycles = a & 0x80 ? 0 : 25;
    if (a & 0x80) wr(0x91, a);
    else { wr(0xDC00, 0xBD); const x = rd(0xDC01); wr(0xDC00, a); if (x === 0xFF) wr(0x91, a); }
    cycles += scnkey(rd, wr) + 62;
    rd(0xDC0D);
    return cycles;
  }

  // A thrown jump: the game resets its stack (TXS) and jumps to one of its entries, which the
  // program's loop starts again.
  class Goto { constructor(to) { this.to = to; } }

  function create(M) {
    const P = { M, io: null, I: 1, C: 0, irqs: {}, CHECKPOINTS: null, irqBytes: null, cpuPort: 0x36 };
    // The bytes the interrupt changes and the main program reads: the main program reads them
    // through P.io.irqByte and writes them through P.io.store (kit/c64/lockstep.js), which on the
    // page are M itself
    const SH = new Uint8Array(65536);
    P.inIrq = false;
    // (under SEI no interrupt can come, and the main program reads its own bytes)
    const R = (a) => (SH[a] && !P.inIrq && !P.I ? P.io.irqByte(a) & 255 : M[a]);
    const W = (a, v) => { v &= 255; if (SH[a] && !P.inIrq) P.io.store(a, v); else M[a] = v; return v; };
    const rd = (a) => { a &= 0xFFFF; return a >= 0xD000 && a < 0xE000 ? P.io.read(a) & 255 : a >= 0xE000 ? rom(a) : R(a); };
    const wr = (a, v) => { a &= 0xFFFF; v &= 255; if (a >= 0xD000 && a < 0xE000) P.io.write(a, v); else W(a, v); };
    const rom = (a) => { if (a >= 0xE000 && a < 0xE000 + KERNAL_E000.length) return KERNAL_E000[a - 0xE000]; throw new Error('the port reads ROM at $' + a.toString(16)); };
    for (const a of [ground_state, turn_frames, sprite_bg_hits, sprite_hits, leave_flag, wall_request, wall_direction,
      landed_bits, touched_bits, shot_permit, hit_bits, hitting_shots, kernal_last_key, random_index,
      frame_counter, flash_count, death_sweep_delay, drift_x, drift_y, 0x06, 0x07, 0x08, 0x09, 0x0A, 0x0B]) SH[a] = 1;
    for (let x = 0; x < 8; x++) for (const t of [object_x, object_y, slot_dx, slot_dy, slot_life, fall_speed, 0x07F8]) SH[t + x] = 1;
    P.irqBytes = [];
    for (let a = 0; a < 65536; a++) if (SH[a]) P.irqBytes.push(a);
    const inc = (a) => W(a, R(a) + 1);
    const dec = (a) => W(a, R(a) - 1);
    // a read-modify-write of a chip's register (INC, DEC): the old value written, then the new
    const rmw = (a, f) => { const v = rd(a); wr(a, v); wr(a, f(v) & 255); };
    const sei = () => { P.I = 1; };
    const cli = () => { P.I = 0; };
    P.sei = sei; P.cli = cli;
    const go = (to) => { throw new Goto(to); };

    // ---- random numbers: next_random reads page $CE in turn, its own operand the index
    // the index is read once: the LDA's operand is an instruction byte, and the INC's read is the
    // one the main program's count of reads includes
    function next_random() {
      const i = R(random_index);
      W(random_index, i + 1);
      return M[0xCE00 + i];
    }

    // ---- the screen's cells
    function build_row_tables() {
      W(cell_pointer_lo, 0); W(cell_pointer_hi, 4);
      for (let x = 0; x < 0x20; x++) {
        W(screen_row_lo + x, R(cell_pointer_lo)); W(screen_row_hi + x, R(cell_pointer_hi));
        const s = R(cell_pointer_lo) + 0x28;
        W(cell_pointer_lo, s & 255); W(cell_pointer_hi, (R(cell_pointer_hi) + (s >> 8)) & 255);
      }
    }
    // point_at_cell: leaves X the row and Y the column, which callers go on to use
    function point_at_cell() {
      const x = R(cell_row);
      W(cell_pointer_hi, R(screen_row_hi + x)); W(cell_pointer_lo, R(screen_row_lo + x));
      return R(cell_column);
    }
    const cellAddress = (y) => ((R(cell_pointer_lo) | R(cell_pointer_hi) << 8) + y) & 0xFFFF;
    function read_cell() { const y = point_at_cell(); return rd(cellAddress(y)); }
    function write_cell() {
      const y = point_at_cell();
      wr(cellAddress(y), R(cell_char));
      W(cell_pointer_hi, (R(cell_pointer_hi) + 0xD4) & 255);
      wr(cellAddress(y), R(cell_colour));
    }
    function clear_whole_screen() {
      for (let x = 0; x < 256; x++) {
        W(0x0400 + x, 0x20); W(0x0500 + x, 0x20); W(0x0600 + x, 0x20); W(0x0700 + x, 0x20);
        wr(0xD800 + x, 1); wr(0xD900 + x, 1); wr(0xDA00 + x, 1); wr(0xDB00 + x, 1);
      }
      wr(0xD018, 0x18); wr(0xD016, 0x18);
    }
    function write_brick() {
      write_cell(); inc(cell_char); inc(cell_column);
      write_cell(); dec(cell_char); dec(cell_column);
    }
    function draw_room_walls() {
      wr(0xD022, 0x0B); wr(0xD023, 0x0A);
      W(cell_colour, 9); W(cell_char, 0x40); W(cell_column, 0);
      do {
        W(cell_row, 3); write_brick();
        W(cell_row, 0x18); write_brick();
        inc(cell_column); inc(cell_column);
      } while (R(cell_column) !== 0x28);
      W(cell_row, 3);
      do {
        W(cell_column, 0); write_brick();
        W(cell_column, 0x26); write_brick();
        inc(cell_row);
      } while (R(cell_row) !== 0x18);
      draw_openings();
    }
    // the openings of the room's four walls, in the opening characters, yellow
    function draw_openings() {
      W(cell_colour, 7);
      const r = R(room_number);
      W(cell_column, 8);
      do {
        W(cell_row, 3);
        if (!R(wall_top + r)) { W(cell_char, 0x44); write_cell(); }
        W(cell_row, 0x18);
        if (!R(wall_bottom + r)) { W(cell_char, 0x45); write_cell(); }
        inc(cell_column);
      } while (R(cell_column) !== 0x20);
      W(cell_row, 8);
      do {
        W(cell_column, 0);
        if (!R(wall_left + r)) { W(cell_char, 0x42); write_cell(); inc(cell_column); write_cell(); }
        W(cell_column, 0x26);
        if (!R(wall_right + r)) { W(cell_char, 0x43); write_cell(); inc(cell_column); write_cell(); }
        inc(cell_row);
      } while (R(cell_row) !== 0x14);
      draw_wall_lights();
    }
    // the four wall lights at the right of the panel, then the minimap
    function draw_wall_lights() {
      W(cell_row, 0); W(cell_column, 0x26); W(cell_char, 0x1E);
      const r = R(room_number);
      draw_wall_light(R(wall_top + r));
      W(cell_char, 0x1F); inc(cell_column); inc(cell_row);
      draw_wall_light(R(wall_right + r));
      W(cell_char, 0x1D); dec(cell_column); dec(cell_column);
      draw_wall_light(R(wall_left + r));
      W(cell_char, 0x1C); inc(cell_row); inc(cell_column);
      draw_wall_light(R(wall_bottom + r));
      draw_minimap();
    }
    function draw_wall_light(w) {
      if (w === 0xFF) W(cell_colour, 0);
      else {
        if (w & 0xF0) W(cell_char, 0x56);
        W(cell_colour, R(strength_colours + (w & 0x0F)));
      }
      write_cell();
    }
    function draw_minimap() {
      W(map_cell_index, 0);
      do {
        const x = R(map_cell_index);
        W(cell_column, R(minimap_columns + x)); W(cell_row, R(minimap_rows + x));
        W(cell_colour, 4);
        W(map_cell_room, (R(minimap_offsets + x) + R(room_number)) & 255);
        draw_map_cell();
        inc(map_cell_index);
      } while (R(map_cell_index) !== 9);
    }
    function draw_map_cell() {
      const room = R(map_cell_room);
      const off = () => { W(cell_char, 0x20); write_cell(); };
      if (room & 0x80) return off();
      if (!((room - 0x64) & 0x80)) return off();
      const w = (R(minimap_west_offsets + R(map_cell_index)) + R(west_count)) & 255;
      if (w === 0xFF || w === 0x0A) return off();
      if (room === R(room_number)) W(cell_colour, 7);
      let bits = 0;
      if (!R(wall_top + room)) bits |= 1;
      if (!R(wall_right + room)) bits |= 2;
      if (!R(wall_bottom + room)) bits |= 4;
      if (!R(wall_left + room)) bits |= 8;
      W(cell_char, (bits + 0x46) & 255);
      write_cell();
    }

    // ---- the map's walls
    function roll_wall_strength() { return (next_random() & 7) | 3; }
    function build_map_walls() {
      for (let x = 0; x < 0x64; x++) {
        W(room_clock + x, 0x10);
        if (R(wall_top + x) !== 0xFF) W(wall_top + x, roll_wall_strength());
        if (R(wall_bottom + x) !== 0xFF) W(wall_bottom + x, roll_wall_strength());
        if (R(wall_right + x) !== 0xFF) W(wall_right + x, roll_wall_strength());
        if (R(wall_left + x) !== 0xFF) W(wall_left + x, roll_wall_strength());
      }
      W(room_clock, 0x10);
      place_locks();
    }
    function place_locks() {
      for (const a of [lock_9_right_3, lock_9_right_13, lock_9_right_23, lock_9_right_33,
        lock_9_left_4, lock_9_left_14, lock_9_left_24, lock_9_left_34]) W(a, 0x90);
      W(lock_a_bottom_34, 0xA1);
      W(lock_a_top_44, 0xA1);
      W(lock_b_bottom_66, 0xB2);
      W(lock_b_top_76, 0xB2);
      W(lock_c_right_41, 0xC3);
      W(lock_c_left_42, 0xC3);
      W(lock_d_bottom_62, 0xD4);
      W(lock_d_top_72, 0xD4);
      for (const a of [lock_e_right_47, lock_e_right_57, lock_e_right_67, lock_e_left_48,
        lock_e_left_58, lock_e_left_68]) W(a, 0xE5);
      W(lock_f_right_68, 0xF6);
      W(lock_f_left_69, 0xF6);
    }

    // ---- the sprites
    function place_sprites() {
      let wide = 0, tall = 0, mc = 0, on = 0;
      W(sprite_wide_bits, 0);
      W(sprite_tall_bits, 0);
      W(sprite_mc_bits, 0);
      W(sprite_on_bits, 0);
      for (let x = 0; x < 8; x++) {
        const y2 = x * 2;
        wr(0xD001 + y2, R(object_y + x) + R(shake_y));
        const s = (((R(shake_x) << 1) & 255) + R(object_x + x)) & 255;
        const sx = s << 1;
        wr(0xD000 + y2, sx & 255);
        if (sx > 255) wr(0xD010, rd(0xD010) | R(object_bit + x));
        else wr(0xD010, (R(object_bit + x) ^ 0xFF) & rd(0xD010));
        mc |= R(object_multicolour + x); wide |= R(object_wide + x); tall |= R(object_tall + x); on |= R(object_on + x);
        W(sprite_mc_bits, mc); W(sprite_wide_bits, wide); W(sprite_tall_bits, tall); W(sprite_on_bits, on);
      }
      wr(0xD01D, wide); wr(0xD017, tall); wr(0xD01C, mc); wr(0xD015, on);
    }
    function free_slots_from_x(x) {
      for (; x < 8; x++) {
        W(object_x + x, 0);
        W(object_y + x, 0);
        W(object_wide + x, 0);
        W(object_tall + x, 0);
        W(object_on + x, 0);
        W(object_multicolour + x, 0);
      }
    }

    // ---- the room
    function clear_play_area() {
      W(cell_row, 4); W(cell_colour, 1);
      do {
        W(cell_column, 2); W(cell_char, 0x20);
        do { write_cell(); inc(cell_column); } while (R(cell_column) !== 0x26);
        inc(cell_row);
      } while (R(cell_row) !== 0x18);
    }
    const dp = () => R(data_pointer_lo) | R(data_pointer_hi) << 8;
    const at = (y) => rd((dp() + y) & 0xFFFF);
    function next_source() { if (!inc(data_pointer_lo)) inc(data_pointer_hi); }
    function next_dest() { if (!inc(copy_pointer_lo)) inc(copy_pointer_hi); }
    // the room's record: block runs to $FF, the two sprite multicolours, the wave's title to a 0, the
    // 160 bytes of wave tables, and the sprite set to unpack (or 0, none)
    function load_room() {
      clear_play_area();
      const r = R(room_number);
      W(data_pointer_lo, R(room_data_lo + r)); W(data_pointer_hi, R(room_data_hi + r));
      for (;;) {
        const c = at(0);
        if (c === 0xFF) { next_source(); break; }
        W(cell_column, c); next_source();
        W(cell_row, at(0)); next_source();
        W(cell_char, 0x5E); W(cell_colour, 9);
        const n = at(0);
        if (!(n & 0x80)) { let x = n; do { write_brick(); inc(cell_column); inc(cell_column); x = (x - 1) & 255; } while (x); }
        else { let x = n & 0x1F; do { write_brick(); inc(cell_row); x = (x - 1) & 255; } while (x); }
        next_source();
      }
      wr(0xD025, at(0)); next_source();
      wr(0xD026, at(0));
      for (let x = 0; ; x = (x + 1) & 255) {
        next_source();
        const a = at(0);
        if (!a) break;
        W((0x0450 + x) & 0xFFFF, a);
      }
      next_source();
      W(copy_count, 0xA0); W(copy_pointer_lo, 0x5F); W(copy_pointer_hi, 0x4F);
      do {
        wr(R(copy_pointer_lo) | R(copy_pointer_hi) << 8, at(0));
        next_source(); next_dest();
      } while (dec(copy_count));
      if (!at(0)) return;
      W(unpack_dest_hi, 8); W(unpack_dest_lo, 0);
      if (R(room_number) === 0x49) { W(unpack_source_hi, 0x17); W(unpack_source_lo, 0); }
      else { W(unpack_source_hi, at(0)); W(unpack_source_lo, at(1)); }
      unpack_from_source();
    }
    // unpack_sprites, which moves its own operands on: a byte other than 0 or $FF is copied once;
    // 0 or $FF and a count n make n copies; 0 or $FF and a 0 end the set
    const src = () => R(unpack_source_lo) | R(unpack_source_hi) << 8;
    function step_source() { if (!inc(unpack_source_lo)) inc(unpack_source_hi); }
    function unpack_from_source() {
      W(unpack_next_lo, R(unpack_source_lo)); W(unpack_next_hi, R(unpack_source_hi));
      unpack_sprites();
    }
    function unpack_sprites() {
      for (;;) {
        let a = rd(src()), y = 1;
        if (a === 0 || a === 0xFF) {
          const n = rd(((R(unpack_next_lo) | R(unpack_next_hi) << 8) + 1) & 0xFFFF);
          if (!n) return;
          y = n; step_source();
        }
        do {
          wr(R(unpack_dest_lo) | R(unpack_dest_hi) << 8, a);
          if (!inc(unpack_dest_lo)) inc(unpack_dest_hi);
          y = (y - 1) & 255;
        } while (y);
        step_source();
        W(unpack_next_lo, R(unpack_source_lo)); W(unpack_next_hi, R(unpack_source_hi));
      }
    }


    // ---- sound
    function silence_sid() {
      wr(0xD404, 8); wr(0xD40B, 8); wr(0xD412, 8); wr(0xD418, 0x0F);
      wr(0xD405, 0); wr(0xD40C, 0); wr(0xD413, 0);
      wr(0xD406, 0xF4); wr(0xD40D, 0xF4); wr(0xD414, 0xF4);
    }
    function hit_snare() {
      wr(0xD40B, 0x80);
      if (R(drums_off)) return;
      wr(0xD40C, 8); wr(0xD40D, 0); wr(0xD408, 0x30); wr(0xD40B, 0x81);
    }
    function hit_bass_drum() {
      wr(0xD412, 0x80);
      if (R(drums_off)) return;
      wr(0xD413, 5); wr(0xD414, 0); wr(0xD40F, 0x10); wr(0xD412, 0x81);
    }
    // the drums, a step every six frames; c is the carry the interrupt came in with, which the first
    // ROL shifts into the snare's bits (a bit the bar's reload throws away before it plays). Returns
    // the carry it leaves.
    function play_drums(c) {
      if (dec(drum_wait)) return c;
      W(drum_wait, 6);
      let a = R(snare_bits); let out = a >> 7; W(snare_bits, ((a << 1) | c) & 255);
      if (out) hit_snare();
      a = R(bass_bits); const out2 = a >> 7; W(bass_bits, ((a << 1) | out) & 255);
      if (out2) hit_bass_drum();
      if (inc(drum_step) !== 8) return 0;
      W(drum_step, 0);
      let bar = inc(drum_bar);
      let carry = 0;
      if (bar === 4) { W(drum_bar, 0); bar = 0; carry = 1; }
      W(snare_bits, R(snare_bars + bar)); W(bass_bits, R(bass_bars + bar));
      return carry;
    }
    // c is the carry the caller leaves, which the ADC adds; returns the carry out
    function make_room_rhythm(c) {
      const x = R(room_number);
      let a = rd(0xE000 + x);
      W(snare_bars, a);
      const s = a + rd(0xE001 + x) + c;
      a = s & 255; c = s >> 8;
      W(snare_bar_2, a);
      a ^= 0xFF; W(snare_bar_3, a);
      a &= rd(0xE002 + x); W(snare_bar_4, a);
      a = rd(0xE003 + x) | 0xAA; W(bass_bars, a); W(bass_bar_3, a);
      a = rd(0xE004 + x) | 0xAA; W(bass_bar_2, a); W(bass_bar_4, a);
      W(drum_wait, 1); W(drum_bar, 1);
      W(snare_bits, 0); W(bass_bits, 0); W(drum_step, 0);
      return c;
    }
    function play_ping(a) {
      wr(0xD401, a); wr(0xD404, 8); wr(0xD405, 0x0B); wr(0xD406, 0);
      W(zap_step, 0); wr(0xD404, 0x81);
    }
    function start_zap() {
      wr(0xD404, 8); W(zap_step, 3); wr(0xD401, 3);
      wr(0xD405, 0x0B); wr(0xD406, 0); wr(0xD404, 0x21);
    }
    // the zap's pitch, four ROLs of its step with the carry play_drums left coming in at the bottom
    function sound_effects(c) {
      if (R(zap_step)) {
        let a = inc(zap_step);
        for (let k = 0; k < 4; k++) { const o = a >> 7; a = ((a << 1) | c) & 255; c = o; }
        if (R(frozen_flag)) a ^= R(title_room);
        else { a ^= R(room_number); a ^= rd(0xD000); }
        wr(0xD401, a);
        c = 1;                                                   // CPY #$00
      }
      run_player_flash();
      return c;
    }
    function run_player_flash() {
      if (!R(player_flash)) return;
      if (dec(player_flash)) wr(0xD027, R(player_flash));
      else wr(0xD027, 1);
    }

    // ---- the interrupt, once a frame on line 257
    function frame_interrupt() {
      P.inIrq = true;
      try {
        if (!frame_body()) return -1;
        return kernal(rd, wr);
      } finally { P.inIrq = false; }
    }
    // all of it but the KERNAL's handler it ends in; false when the raster did not interrupt
    function frame_body() {
      if (!(rd(0xD019) & 1)) return false;
      let c = play_drums(P.C);
      c = sound_effects(c);
      if (R(frozen_flag)) place_sprites();
      else if (R(death_phase)) death_frame();
      else { shake_screen(); move_all_objects(); place_sprites(); }
      wr(0xD019, 0x81);
      wr(0xD011, rd(0xD011) | 0x80);
      wr(0xD012, 1);
      W(sprite_bg_hits, rd(0xD01F));
      W(sprite_hits, rd(0xD01E));
      flash_screen(); colour_panel(); drift_specks(); animate_portals();
      inc(frame_counter);
      find_touches(); read_fire();
      return true;
    }
    P.irqs[0x4084] = frame_interrupt;
    P.irqs[0xEA31] = () => { P.inIrq = true; try { return kernal(rd, wr); } finally { P.inIrq = false; } };

    function flash_screen() {
      if (!R(flash_count)) return;
      if (!R(strobe_off)) {
        if (dec(flash_wait)) return;
        if (!(rd(0xD020) & 0x0F)) {
          wr(0xD020, R(flash_colour)); wr(0xD021, R(flash_colour)); W(flash_wait, 1);
          return;
        }
        W(flash_wait, R(bomb_bursts));
      }
      wr(0xD020, 0); wr(0xD021, 0); dec(flash_count);
    }
    function colour_panel() {
      let c = R(bar_colour) >= 6 ? 1 : 0;
      const a = R(bar_colour) === 6 ? 2 : 6;
      W(bar_colour, a);
      for (let x = 10; x; x--) wr(0xD830 + x, a);
      if (dec(cycle_wait)) return;
      W(cycle_wait, 3);
      const i = inc(cycle_index) & 0x0F;
      W(cycle_index, i);
      wr(0xD81A, R(cycle_colours + i));
      const j = (i + 7 + c) & 0x0F;
      const b = R(cycle_colours + j);
      wr(0xD842, b);
      for (let x = 7; x; x--) wr(0xD805 + x, b);
      colour_bricks(); colour_help();
    }
    function colour_bricks() {
      const r = R(room_number);
      if (!R(frozen_flag) && R(room_clock + r) && R(room_clock + r) !== 0xFF) { wr(0xD022, 0x0B); return; }
      wr(0xD022, R(cycle_colours + R(cycle_index)));
    }
    function colour_help() {
      if (!R(frozen_flag)) return;
      for (let y = 0x14; y; y--) {
        const i = R(cycle_index);
        let a = R(cycle_colours + i);
        wr(0xD949 + y, a); wr(0xD971 + y, a);
        wr(0xD999 + y, R(cycle_colours + ((i + 2) & 0x0F)));
        wr(0xD9E9 + y, R(cycle_colours + ((i + 4) & 0x0F)));
      }
    }
    function animate_portals() {
      const r = R(room_clock + R(room_number));
      if (r && r !== 0xFF) return;
      const top = R(glyph_top_opening);
      for (let x = 0; x < 8; x++) {
        const l = R(glyph_left_opening + x);
        W(glyph_left_opening + x, ((l << 1) & 255) + (l >> 7));
        const g = R(glyph_right_opening + x);
        W(glyph_right_opening + x, (g >> 1) | ((g & 1) << 7));
        W(glyph_top_opening + x, R(top_opening_rows + x));
      }
      W(top_opening_last_row, top);
      const bottom = R(bottom_opening_last_row);
      for (let x = 8; x; x--) W(top_opening_last_row + x, R(bottom_opening_base + x));
      W(glyph_bottom_opening, bottom);
    }
    function drift_specks() {
      if (!(R(frame_counter) & 1)) return;
      for (let x = 0; x < 8; x++) {
        const oc = R(speck_column + x), or = R(speck_row + x);
        W(cell_column, oc); W(cell_row, or);
        let y = R(speck_speed + x);
        do {
          if (inc(speck_phase + x) === 4) {
            W(speck_phase + x, 0);
            dec(cell_column); dec(cell_row);
            if (R(cell_column) === 1) W(cell_column, 0x26);
            if (R(cell_row) === 3) { W(cell_row, 0x17); W(speck_speed + x, (next_random() & 3) + 1); }
          }
          y = (y - 1) & 255;
        } while (y);
        W(cell_colour, 9);
        W(speck_column + x, R(cell_column)); W(speck_row + x, R(cell_row));
        W(saved_index, x);
        W(cell_row, or); W(cell_column, oc); W(cell_char, 0x20);
        put_speck();
        W(cell_char, (R(speck_phase + x) + 0x23) & 255);
        W(cell_column, R(speck_column + x)); W(cell_row, R(speck_row + x));
        put_speck();
      }
    }
    function put_speck() {
      const a = read_cell() & 0x7F;
      if (a === 0x21 || a === 0x27) return;
      if ((a & 0x78) === 0x20) write_cell();
    }
    function shake_screen() {
      const w = R(wall_request);
      if (!w || w === 0xFF) {
        wr(0xD016, 0x18); wr(0xD011, (rd(0xD011) & 0x80) | 0x1B);
        W(shake_y, 3); W(shake_x, 0);
        return;
      }
      if (R(frame_counter) & 1) return;
      if (w & 0xF0) return shake_screen_rest();
      if (!dec(wall_request)) { wr(0xD016, 0x18); W(shake_x, 0); return; }
      let a;
      if (rd(0xD016) & 7) { W(shake_x, 0); a = 0; } else { W(shake_x, 1); a = 2; }
      wr(0xD016, a | 0x18);
    }
    function shake_screen_rest() {
      if (!(R(wall_request) & 7)) {
        W(wall_request, 0);
        wr(0xD011, (rd(0xD011) & 0x80) | 0x1B); W(shake_y, 3);
        return;
      }
      dec(wall_request);
      if (rd(0xD011) & 7) { W(shake_y, 0); wr(0xD011, (rd(0xD011) & 0x80) | 0x18); }
      else { W(shake_y, 6); wr(0xD011, (rd(0xD011) & 0x80) | 0x1E); }
    }
    function death_frame() {
      if (R(death_phase) !== 1) return scatter_frame();
      if ((rd(0xD020) & 0x0F) === 6) { wr(0xD020, 0); wr(0xD021, 0); }
      else {
        wr(0xD020, 6); wr(0xD021, 6);
        W(explosion_step, 0); W(explosion_period, 1); W(explosion_wait, 1); W(saved_index, 0x10);
      }
      rmw(0xD027, (v) => v + 1);
    }
    function scatter_frame() {
      if (!dec(explosion_wait)) {
        for (let x = 0; x < 8; x++) {
          if (inc(piece_frame + x) === 0x0C) W(piece_frame + x, 0);
          const y = R(piece_frame + x);
          wr(0xD01C, 0); W(object_multicolour + x, 0);
          W(0x07F8 + x, R(explosion_frames + y));
          wr(0xD027 + x, R(explosion_colours + y));
          W(object_x + x, add_unless_high(R(object_x + x), R(piece_dx + x)));
          W(object_y + x, add_unless_high(R(object_y + x), R(piece_dy + x)));
        }
        if (dec(saved_index)) W(explosion_wait, R(explosion_period));
        else {
          W(saved_index, 0x10);
          const s = inc(explosion_step);
          const p = (s + R(explosion_period)) & 255;
          W(explosion_period, p); W(explosion_wait, p);
        }
      }
      place_sprites();
    }
    function add_unless_high(a, y) {
      if (!a) return 0;
      W(death_sweep_delay, a);
      if ((a & 0xF0) === 0xF0) return 0;
      return (y + a) & 255;
    }

    // ---- the objects, each frame
    function move_all_objects() {
      for (let x = 0; x < 8; x++) {
        move_creature(x);
        check_shot(x);
        if (R(object_falls + x) && R(object_on + x)) fall_toward_wall(x);
      }
    }
    function negate(a) { return (-a) & 255; }
    function move_creature(x) {
      if (!x || !R(object_on + x) || R(frozen_flag)) return;
      const y = R(slot_type + x);
      if (R(type_colour + y) & 0x80) rmw(0xD027 + x, (v) => v + 1);
      if (!R(object_falls + x)) {
        let a = (R(slot_dx + x) + R(object_x + x)) & 255;
        W(object_x + x, a);
        if ((a & 0xFC) === 0x10 || (a & 0xFC) === 0x98) {
          const d = negate(R(slot_dx + x)); W(slot_dx + x, d);
          W(object_x + x, (d + R(object_x + x)) & 255);
          expire_on_bounce(x);
        }
        a = (R(slot_dy + x) + R(object_y + x)) & 255;
        W(object_y + x, a);
        if ((a & 0xFC) === 0x4C || (a & 0xFC) === 0xD8) {
          const d = negate(R(slot_dy + x)); W(slot_dy + x, d);
          W(object_y + x, (d + R(object_y + x)) & 255);
          expire_on_bounce(x);
        }
        return;
      }
      const g = R(object_gravity + x);
      if (g === 0 || g === 4) {
        const d = g === 0 ? R(slot_dx + x) : negate(R(slot_dx + x));
        const a = (d + R(object_x + x)) & 255;
        W(object_x + x, a);
        if ((a & 0xFC) === 0x10 || (a & 0xFC) === 0x98) {
          W(slot_dx + x, negate(R(slot_dx + x)));
          W(object_x + x, (negate(d) + R(object_x + x)) & 255);
        }
      } else {
        const d = g === 6 ? negate(R(slot_dx + x)) : R(slot_dx + x);
        const a = (d + R(object_y + x)) & 255;
        W(object_y + x, a);
        if ((a & 0xFC) === 0x4C || (a & 0xFC) === 0xD8) {
          W(slot_dx + x, negate(R(slot_dx + x)));
          W(object_y + x, (negate(d) + R(object_y + x)) & 255);
        }
      }
    }
    function expire_on_bounce(x) {
      if (R(slot_life + x)) return;
      if (!R(slot_after_life + x)) return;
      W(slot_life + x, 1);
    }
    // the 2 by 2 cells beside object x on the side of its gravity: contact bits and openings
    function solid(a, x) {
      a &= 0xF0;
      if (a === 0x40) return true;
      return x === 0 && a === 0x50;
    }
    function count_opening(a) { if (a === R(opening_char)) inc(opening_count); }
    function probe_wall_contact(x) {
      const y = R(object_gravity + x);
      W(object_contact + x, 0);
      W(cell_column, ((((R(object_x + x) - 0x0C) & 255) >> 2) + R(probe_column_offset + y)) & 255);
      W(cell_row, ((((R(object_y + x) - 0x2D) & 255) >> 3) + R(probe_row_offset + y)) & 255);
      W(opening_count, 0);
      W(opening_char, R(opening_chars + y));
      W(probe_slot, x);
      let a = read_cell(); count_opening(a);
      if (solid(a, x)) W(object_contact + x, R(object_contact + x) | (8));
      let col = R(cell_column);
      a = rd(cellAddress((col + 2) & 255)); count_opening(a);
      if (solid(a, x)) W(object_contact + x, R(object_contact + x) | (4));
      inc(cell_row); inc(cell_row);
      W(probe_slot, x);
      a = read_cell(); count_opening(a);
      if (solid(a, x)) W(object_contact + x, R(object_contact + x) | (2));
      col = R(cell_column);
      a = rd(cellAddress((col + 2) & 255)); count_opening(a);
      if (solid(a, x)) W(object_contact + x, R(object_contact + x) | (1));
    }
    function fall_toward_wall(x) {
      if (x === 0) apply_drift();
      const y = R(object_gravity + x) & 0x0E;
      W(fall_old_x, R(object_x + x)); W(fall_old_y, R(object_y + x));
      const s = R(fall_speed + x);
      if (y === 0) W(object_y + x, (R(fall_old_y) - s) & 255);
      else if (y === 2) W(object_x + x, (R(fall_old_x) + s) & 255);
      else if (y === 4) W(object_y + x, (R(fall_old_y) + s) & 255);
      else W(object_x + x, (R(fall_old_x) - s) & 255);
      probe_wall_contact(x);
      if (R(object_contact + x) & R(contact_mask + y)) {
        if (y !== 0 && y !== 4) W(object_x + x, (R(fall_old_x) & 0xFC) | (y === 2 ? 3 : 0));
        else W(object_y + x, (R(fall_old_y) & 0xF8) | (y === 4 ? 7 : 0));
        landed_on_wall(x);
        W(fall_speed + x, 0);
        W(landed_bits, R(landed_bits) | (R(object_bit + x)));
        if (x === 0) W(ground_state, 1);
        return;
      }
      if (dec(fall_delay + x)) return;
      W(fall_delay + x, R(fall_delay_reload + x));
      const f = inc(fall_speed + x);
      if (f === R(max_fall_speed + y)) dec(fall_speed + x);
    }
    function landed_on_wall(x) {
      if (R(ground_state) === 1 || x !== 0) return;
      W(turn_frames, 0x80);
      const n = R(opening_count);
      if (n && n !== 1) {
        const c = R(room_clock + R(room_number));
        if (!c || c === 0xFF) W(leave_flag, 0xFF);
      }
      if (!R(goats_done)) return;
      request_wall_damage();
      W(wall_direction, R(object_gravity));
    }
    function request_wall_damage() { if (!R(wall_request)) W(wall_request, 0xFF); }
    function apply_drift() {
      W(object_x, (R(object_x) + R(drift_x)) & 255);
      W(object_y, (R(object_y) + R(drift_y)) & 255);
      if (dec(drift_decay)) return;
      W(drift_decay, 2);
      for (const d of [drift_x, drift_y]) {
        const v = R(d);
        if (!v) continue;
        if (!(v & 0x80)) W(d, (v - 1) & 255);
        else W(d, (v + 1) & 255);
      }
    }
    function check_shot(x) {
      if (R(slot_shot_flag + x) !== 0xFF) return;
      if (!(R(object_bit + x) & R(sprite_hits))) return;
      for (let k = 1; k < 8; k++) {
        if (!(R(object_bit + k) & R(sprite_hits))) continue;
        if (R(slot_shot_flag + k) === 0xFF) continue;
        if (R(type_when_shot + R(slot_type + k)) === 0x0F) continue;
        box_test(k, x);
      }
    }
    // signed tests as the game makes them: CMP #$10 and the sign of the result
    const under16 = (a) => ((a - 0x10) & 0x80) !== 0;
    function box_test(x, y) {
      let a = (R(object_x + x) - R(object_x + y)) & 255;
      if (a & 0x80) a ^= 0xFF;
      if (!under16(a)) return;
      a = (R(object_y + y) - R(object_y + x) - 1) & 255;
      if (a & 0x80) a ^= 0xFF;
      if (!under16(a)) return;
      W(hit_bits, R(hit_bits) | (R(object_bit + x)));
      W(hitting_shots, R(hitting_shots) | (R(object_bit + y)));
    }
    function find_touches() {
      if (!(R(sprite_hits) & 1)) return;
      for (let x = 1; x < 8; x++) if (R(object_bit + x) & R(sprite_hits)) check_touch(x);
    }
    function check_touch(x) {
      let a = (R(object_x) - R(object_x + x)) & 255;
      if (a & 0x80) a ^= 0xFF;
      if (!under16(a)) return;
      a = (R(object_y) - R(object_y + x)) & 255;
      if (a & 0x80) a ^= 0xFF;
      if (!under16(a)) return;
      W(touched_bits, R(touched_bits) | (R(object_bit + x)));
    }
    function read_fire() {
      if (rd(0xDC00) & 0x10) { W(fire_wait, 3); W(shot_permit, 0); return; }
      if (dec(fire_wait)) return;
      W(fire_wait, 5); W(shot_permit, 0xFF);
    }


    // ---- the creatures, on the player's turn
    // a thrown refusal: check_item_flag and start_on_type drop spawn_creature's return address
    const REFUSED = {};
    // the first free slot from the type's first slot; X past 7 is the stray slot room 68's short
    // record gives in this copy, whose writes land in the program's own code: the game crashes there
    function spawn_creature(y) {
      let x = R(type_first_slot + y);
      for (;;) {
        if (x >= 8 && x !== 8) {
          if (!R((object_on + x) & 0xFFFF)) go('crash');
        } else if (!R(object_on + x)) {
          W(slot_dx + x, 0); W(slot_dy + x, 0);
          if (R(type_spawn_period + y) === 0xFF) {
            if (!R(shot_permit)) { x++; if (x === 8) return; continue; }
            W(shot_permit, 0); start_zap();
          }
          break;
        }
        x = (x + 1) & 255;
        if (x === 8) return;
      }
      if (R(room_clock + R(room_number)) === 0xFF) { wr(0xD404, 0); W(zap_step, 0); return; }
      try { check_item_flag(x, y); } catch (e) { if (e === REFUSED) return; throw e; }
      if ((R(type_start_x + y) & 0xF0) === 0xF0) {
        try { start_on_type(x, y); } catch (e) { if (e === REFUSED) return; throw e; }
        return become_type(x, y);
      }
      if (R(type_colour + y) & 0x10) {
        W(object_x + x, R(type_start_x + y)); W(object_y + x, R(type_start_y + y));
        return become_type(x, y);
      }
      const sx = (next_random() & 0x1F) + R(type_start_x + y);
      W(object_x + x, sx & 255);
      W(object_y + x, ((next_random() & 0x1F) + R(type_start_y + y) + (sx >> 8)) & 255);
      become_type(x, y);
    }
    function check_item_flag(x, y) {
      if (!R(type_item + y)) return;
      const i = R(type_item + y) & 0x0F;
      if (R(item_flags + i)) throw REFUSED;
      W(item_flags + i, 0x0F);
    }
    function start_on_type(x, y) {
      for (let k = 0; k < 8; k++) {
        if ((R(type_start_x + y) & 7) !== R(slot_type + k)) continue;
        if (!R(object_on + k)) continue;
        W(start_y_copy, R(object_y + k)); W(start_x_copy, R(object_x + k));
        W(object_y + x, R(start_y_copy)); W(object_x + x, R(start_x_copy));
        return;
      }
      throw REFUSED;
    }
    function become_type(x, y) {
      W(slot_type + x, y);
      W(slot_shot_flag + x, R(type_spawn_period + y));
      if (R(type_colour + y) & 0x20) W(slot_shot_flag + x, 0xFF);
      const g = R(type_gravity + y);
      if (g === 0x80 || g === 0xCC) {
        if (g === 0xCC) W(fall_speed + x, 0xFC);
        W(object_gravity + x, next_random() & 6);
        W(slot_dx + x, ((next_random() & 7) - 4) & 255);
      } else {
        random_speeds(x, g);
        W(object_gravity + x, R(type_gravity + y));
      }
      W(0x07F8 + x, R(type_first_frame + y));
      if ((R(type_speed_x + y) & 0xF0) === 0x80) special_start(x, y);
      else if (R(type_gravity + y) !== 0x81) { W(slot_dx + x, R(type_speed_x + y)); W(slot_dy + x, R(type_speed_y + y)); }
      W(slot_after_life + x, R(type_after_life + y));
      wr(0xD027 + x, R(type_colour + y));
      W(slot_life + x, R(type_lifetime + y));
      W(fall_speed + x, 0); W(spare_speed + x, 0); W(object_multicolour + x, 0);
      W(fall_delay + x, 1);
      W(slot_frame_way + x, R(type_bounce_frames + y) ? 2 : 0);
      W(object_falls + x, R(type_lands + y) ? R(object_bit + x) : 0);
      if (R(type_fall_delay + y) & 0x80) W(fall_delay_reload + x, (next_random() & 7) | 3);
      else W(fall_delay_reload + x, R(type_fall_delay + y));
      W(object_on + x, R(object_bit + x));
      if (R(type_colour + y) & 0x40) W(object_multicolour + x, R(object_bit + x));
      if (R(type_spawn_period + y) === 0xFF) aim_shot(x, y);
    }
    function random_speeds(x, a) {
      if (a !== 0x81) return;
      W(slot_dx + x, ((next_random() & 0x0F) - 7) & 255);
      W(slot_dy + x, ((next_random() & 0x0F) - 7) & 255);
    }
    function special_start(x, y) {
      const a = R(type_speed_x + y);
      if (a === 0x80) {
        W(slot_dx + x, (((next_random() & 7) | 1) - 3) & 255);
        W(slot_dy + x, (((next_random() & 7) | 1) - 3) & 255);
      } else if (a === 0x81) {
        W(slot_dx + x, 1);
        if (!((R(object_x + x) - R(object_x)) & 0x80)) W(slot_dx + x, 0xFF);
        W(slot_dy + x, 2);
        if (!((R(object_y + x) - R(object_y)) & 0x80)) W(slot_dy + x, 0xFE);
      } else if (a === 0x82) W(object_gravity + x, R(object_gravity));
      else if (a === 0x83) { W(slot_dx + x, negate(R(slot_dx + x))); W(slot_dy + x, negate(R(slot_dy + x))); }
      else W(object_gravity + x, (R(object_gravity) + 4) & 7);
    }
    function aim_shot(x, y) {
      const g = R(object_gravity) >> 1;
      if (R(type_lands + y)) {
        if (rd(0xDC00) & R(stick_across_right + g)) {
          if (rd(0xDC00) & R(stick_across_left + g)) W(slot_dx + x, 0);
          else W(slot_dx + x, negate(R(slot_dx + x)));
        }
        W(object_gravity + x, (R(object_gravity) + 4) & 7);
        return;
      }
      if ((read_stick_bit(g) & 3) === 3) W(slot_dy + x, 0);
      else if (!(read_stick_bit(g) & 1)) W(slot_dy + x, negate(R(slot_dy + x)));
      if ((read_stick_bit(g) & 0x0C) === 0x0C) { W(slot_dx + x, 0); return; }
      if (!(read_stick_bit(g) & 4)) W(slot_dx + x, negate(R(slot_dx + x)));
    }
    function read_stick_bit(y) { return rd(0xDC00) & R(stick_masks + y); }
    function animate_creature(x) {
      const y = R(slot_type + x);
      if (!R(object_on + x)) return;
      const way = R(slot_frame_way + x), f = R(0x07F8 + x);
      if (!way) {
        if (f === R(type_last_frame + y)) W(0x07F8 + x, R(type_first_frame + y));
        else W(0x07F8 + x, (f + 1) & 255);
        return;
      }
      if (!(way & 1)) {
        if (f !== R(type_last_frame + y)) { W(0x07F8 + x, (f + 1) & 255); return; }
      } else if (f !== R(type_first_frame + y)) { W(0x07F8 + x, (f - 1) & 255); return; }
      W(slot_frame_way + x, way ^ 0xFF);
    }
    function count_down_life(x) {
      if (!R(slot_life + x)) return;
      if (dec(slot_life + x)) return;
      const y = R(slot_type + x);
      if (R(type_after_life + y) & 0xF0) return life_ended_special(x, y);
      if (!R(type_after_life + y)) return remove_creature(x);
      become_type(x, R(type_after_life + y));
    }
    function remove_creature(x) { W(object_on + x, 0); W(object_falls + x, 0); W(slot_type + x, 0); }
    function life_ended_special(x, y) {
      W(slot_life + x, R(type_lifetime + y));
      const k = R(slot_after_life + x) & 0xF0;
      if (k === 0x90) return wait_above_player(x);
      if (k === 0xA0) return wait_beside_player(x);
      let t = 0;
      for (; t < 8; t++) if ((R(slot_after_life + x) & 0x0F) === R(slot_type + t)) break;
      if (t === 8) return;
      let d = (R(object_x + x) - R(object_x + t)) & 255;
      W(slot_dx + x, d & 0x80 ? chase_speed(negate(d)) : negate(chase_speed(d)));
      d = (R(object_y + x) - R(object_y + t)) & 255;
      W(slot_dy + x, d & 0x80 ? chase_speed(negate(d)) : negate(chase_speed(d)));
    }
    // the frame counter, which the interrupt moves on, read as the main program reads it
    function chase_speed(a) { return R(frame_counter) & 1 ? a & 3 : (a & 3) | 1; }
    function wait_turns(x, pos, d) {
      W(wait_line, R(pos + x) & 0xF0);
      if ((R(pos) & 0xF0) === R(wait_line)) {
        const t = R(slot_after_life + x) & 0x0F;
        if (!t) return remove_creature(x);
        return become_type(x, t);
      }
      if (!(R(d + x) & 0x80)) W(d + x, negate(R(d + x)));
      if (!(((R(pos) & 0xF0) - R(wait_line)) & 0x80)) W(d + x, negate(R(d + x)));
    }
    function wait_above_player(x) { wait_turns(x, object_x, slot_dx); }
    function wait_beside_player(x) { wait_turns(x, object_y, slot_dy); }
    function check_landing(x) {
      if (!R(object_falls + x)) return;
      const y = R(slot_type + x);
      if (!R(type_lands + y)) return;
      if (!(R(object_bit + x) & R(landed_bits))) return;
      W(landed_bits, R(landed_bits) & (R(object_bit + x) ^ 0xFF));
      const a = R(type_after_landing + y);
      if (a === 0xFF) { W(fall_speed + x, 0xFB); return; }
      if (a & 0x80) { request_wall_damage(); W(wall_direction, R(object_gravity + x)); }
      if (!(a & 7)) return remove_creature(x);
      become_type(x, a & 7);
    }
    function touch_creature() {
      if (!R(touched_bits)) return;
      let x = 1;
      for (; x < 8; x++) if (R(object_bit + x) & R(touched_bits)) break;
      if (x === 8) return;
      const y = R(slot_type + x);
      W(touched_bits, 0);
      if (R(object_on + x)) { collect_item(x, y); hurt_player(x, y); }
      const t = R(type_when_touched + y) & 0x0F;
      if (!t) return remove_creature(x);
      if (t === 0x0F) return;
      become_type(x, t);
    }
    function resolve_shots() {
      if (!R(hit_bits)) return;
      for (let x = 1; x < 8; x++) {
        if (R(object_bit + x) & R(hit_bits) && R(object_on + x)) {
          const y = R(slot_type + x), w = R(type_when_shot + y);
          if (!w) { remove_creature(x); add_points(y); }
          else if (w !== 0x0F) { add_points(y); become_type(x, w); }
        }
        if (R(object_bit + x) & R(hitting_shots)) remove_creature(x);
      }
      W(hit_bits, 0); W(hitting_shots, 0);
    }
    function collect_item(x, y) {
      const t = R(type_item + y);
      if (!t) return;
      W(item_flags + (t & 0x0F), 0xFF);
      if ((t & 0xF0) === 0x80) take_goat(t & 0x0F);
      else open_locks(t & 0xF0);
      W(flash_count, 0x18);
    }
    function take_goat(x) {
      if (x === 0x0E) { W(item_flags + x, 0x0F); return; }
      inc(goats_found);
      W(0x0406 + x, R(goat_letter_base + x));
      if (R(goats_found) === 5) W(goats_done, 1);
    }
    function open_locks(lock) {
      W(lock_nibble, lock);
      const open = (w) => (w !== 0xFF && (w & 0xF0) === R(lock_nibble) ? 0 : w);
      for (let x = 0; x < 0x64; x++) {
        W(wall_top + x, open(R(wall_top + x))); W(wall_left + x, open(R(wall_left + x)));
        W(wall_right + x, open(R(wall_right + x))); W(wall_bottom + x, open(R(wall_bottom + x)));
      }
      redraw_wall_state(0);
      W(lives, (R(lives) + 3) & 255);
      draw_lives();
    }
    function add_points(y) {
      let x = R(type_score + y) & 0x0F;
      let n = R(type_score + y) >> 4;
      do {
        add_digit(x);
        n = (n - 1) & 255;
      } while (n);
    }
    function add_digit(x) {
      do {
        const a = (R(0x0405 + x) + 1) & 255;
        W(0x0405 + x, a);
        if (a !== 0x3A) break;
        W(0x0405 + x, 0x30);
        x = (x - 1) & 255;
      } while (x);
    }
    function hurt_player(x, y) {
      if (!(R(type_when_touched + y) & 0xF0)) return;
      play_ping(0x20);
      W(player_flash, 0x40);
      drain(R(type_when_touched + y) >> 4);
    }
    function drain(n) {
      do {
        if (!dec(drain_count)) {
          W(drain_count, R(drain_rate));
          let x = R(bar_column);
          const a = (R(0x0430 + x) + 1) & 255;
          W(0x0430 + x, a);
          if (a === 0x5E) {
            W(0x0430 + x, 0x20);
            x = (x - 1) & 255; W(bar_column, x);
            if (!x) go('lose_life');
          }
        }
        n = (n - 1) & 255;
      } while (n);
      W(drain_wait, 0x10);
    }
    function drain_strength() { drain(1); }
    function refill_strength() {
      let x = R(bar_column), y = 4;
      for (;;) {
        W(0x0430 + x, 0x56);
        if (x === 0x0A) break;
        x++; y--;
        if (!y) { x--; break; }
      }
      W(bar_column, x);
    }
    function fill_strength() { for (let x = 10; x; x--) W(0x0430 + x, 0x56); }
    function tick_room_clock() {
      if (!R(game_running)) return;
      if (dec(0x041F) === 0x2F) { W(0x041F, 0x39); dec(0x041E); }
    }
    function count_room_done() {
      if (inc(0x0447) === 0x3A) { W(0x0447, 0x30); inc(0x0446); }
      if (R(0x0446) === 0x3A) { W(0x0446, 0x30); go('game_won'); }
    }
    function draw_lives() {
      for (let x = 4; x; x--) W(0x046B + x, R(lives_label + x));
      wr(0xD86C, 7);
      let x = R(lives);
      do {
        if (inc(0x046F) === 0x3A) { W(0x046F, 0x30); inc(0x046E); }
        x = (x - 1) & 255;
      } while (x);
    }
    function draw_panel() {
      for (let x = 0; x < 0x20; x++) { W(0x0400 + x, R(panel_row_0 + x)); W(0x0428 + x, R(panel_row_1 + x)); }
    }
    // the walls: one point off the wall the player or a creature hit; a lock, an impervious wall
    // or an open one is left as it is
    function damage_wall() {
      play_ping(2);
      const r = R(room_number), d = R(wall_direction);
      let wall, twin;
      if (d === 0) { W(wall_request, 0xF7); wall = wall_top; twin = twin_bottom_above; }
      else if (d === 4) { W(wall_request, 0xF7); wall = wall_bottom; twin = twin_top_below; }
      else { W(wall_request, 7); if (R(wall_direction) === 6) { wall = wall_left; twin = twin_right_left; } else { wall = wall_right; twin = twin_left_right; } }
      const w = R(wall + r);
      if (!w || (w & 0xF0)) { W(wall_request, 0); return redraw_wall_state(0x4C); }
      const a = (w - 1) & 255;
      if (!a) refill_strength();
      W(wall + r, a); W(twin + r, a);
      redraw_wall_state(a);
    }
    function redraw_wall_state(a) {
      sei();
      if (!a) { W(wall_request, 0); draw_openings(); }
      draw_wall_lights();
      cli();
    }
    function reset_room_state() {
      W(ground_state, 0xFF); W(wall_request, 0); W(shake_x, 0); W(sprite_bg_hits, 0); W(sprite_hits, 0);
      wr(0xD016, 0x18);
      wr(0xD011, (rd(0xD011) & 0x80) | 0x1B);
      W(shake_y, 3);
      silence_sid();
      wr(0xD40C, 5); wr(0xD413, 5); wr(0xD40D, 0); wr(0xD414, 0);
    }


    // ---- the creatures' turn, from player_tick and the attract demo: the keys each call, the
    // creatures every eighth
    function* run_creatures() {
      yield* read_keys();
      for (let x = 0; x < 8; x++) {
        if (R(creature_divider) !== 8) continue;
        const p = R(type_spawn_period + x);
        let spawn = p === 0xFF, now = false;
        if (p && p !== 0xFF) {
          if (dec(type_spawn_timer + x)) now = true;
          else { W(type_spawn_timer + x, R(type_spawn_period + x)); spawn = true; }
        }
        if (!now) {
          if (spawn) spawn_creature(x);
          if (!x || !R(object_on + x)) continue;
        }
        animate_creature(x); count_down_life(x); check_landing(x);
      }
      if (R(game_running)) {
        touch_creature();
        resolve_shots();
        if (!dec(clock_wait)) {
          const r = R(room_number), a = R(room_clock + r);
          if (a && a !== 0xFF) {
            tick_room_clock();
            if (!dec(room_clock + r)) count_room_done();
          }
        }
      }
      if (!dec(creature_divider)) {
        W(creature_divider, 8);
        if (R(game_running) && !dec(drain_wait)) drain_strength();
      }
    }

    // ---- the keys, while a game runs: H the help, B the bomb, the left arrow a new game, D the drums
    function* read_keys() {
      if (!R(game_running)) return;
      const k = R(kernal_last_key);
      if (k === 0x1D) {
        W(frozen_flag, 0x1D);
        // the main program scans the keyboard itself until H is let go
        for (;;) {
          const cy = scnkey(rd, wr);
          if (M[kernal_last_key] === 0x40) break;
          yield { cycles: cy + 19 };
          yield;
        }
        yield* show_help();
      } else if (k === 0x1C) yield* set_off_bomb();
      else if (k === 0x39) go('restart_program');
      else if (k === 0x12) {
        W(drums_off, R(drums_off) ^ (1));
        W(frozen_flag, 1);
        yield* wait_key_up();
      }
      W(frozen_flag, 0);
    }
    // a loop on the key code the interrupt's scan leaves in $C5: its first read is the game's,
    // through irqByte, and once the interrupts have run at a yield P.M holds what the game's held
    function* wait_key_up() { let a = R(kernal_last_key); while (a !== 0x40) { yield; a = M[kernal_last_key]; } }
    function* wait_key_down() { let a = R(kernal_last_key); while (a === 0x40) { yield; a = M[kernal_last_key]; } }
    // the help: the sprites grey, the three rows under the box kept on the stack, the room's text
    // until a key is pressed and let go, then the rows put back (walls and blocks only)
    function* show_help() {
      yield { cp: 0x5E6B };
      const stack = [];
      for (let x = 0; x < 8; x++) { stack.push(rd(0xD027 + x)); wr(0xD027 + x, 0x0B); }
      for (let x = 0; x < 0x14; x++) { stack.push(R(0x054A + x)); stack.push(R(0x059A + x)); stack.push(R(0x05EA + x)); }
      write_help();
      yield { cycles: 0 };
      yield* wait_key_down();
      let a = M[kernal_last_key];
      while (a !== 0x40) { yield; a = M[kernal_last_key]; }
      for (let x = 0x14; x; x--) {
        W(0x05E9 + x, keep_solid_char(stack.pop()));
        W(0x0599 + x, keep_solid_char(stack.pop()));
        W(0x0549 + x, keep_solid_char(stack.pop()));
        wr(0xD9E9 + x, 9); wr(0xD999 + x, 9); wr(0xD949 + x, 9);
      }
      for (let x = 8; x; x--) wr(0xD026 + x, stack.pop());
      wr(0xD027, 1);
      rd(0xD01F);
      W(sprite_bg_hits, 0);
      yield { cycles: 0 };
    }
    function keep_solid_char(a) { return a & 0x40 ? a : 0x20; }
    // the help text: 60 bytes for each room from $A000
    function write_help() {
      let p = 0xA000;
      for (let x = R(room_number); x; x--) p = (p + 0x3C) & 0xFFFF;
      W(help_pointer_lo, p & 255); W(help_pointer_hi, p >> 8);
      for (let y = 0; y < 60; y++) W([0x054A, 0x059A, 0x05EA][(y / 20) | 0] + (y % 20), R((p + y) & 0xFFFF));
    }
    // the bomb: eight bursts of noise, each lasting five of the interrupt's flashes, then every
    // wall of the room that is not locked opens and the player dies
    function* set_off_bomb() {
      yield { cp: 0x5F5A };
      W(bomb_bursts, 8);
      wr(0xD404, 8); wr(0xD404, 0x21);
      W(zap_step, 0);
      let a = 5;
      do {
        const x = a;
        wr(0xD405, 0xF0);
        W(flash_colour, R(cycle_colours + x));
        W(flash_count, 5);
        // a busy loop until the interrupt has counted the flashes down, a random pitch each turn:
        // every read of the count is the game's (irqByte), since how many turns it makes is how
        // many random numbers it takes
        do {
          wr(0xD401, next_random() & 0x1F);
          yield { cycles: 28 };
        } while (R(flash_count));
        a = dec(bomb_bursts);
        yield { cycles: 14 };
      } while (a);
      W(bomb_bursts, 2);
      W(flash_colour, 1);
      const r = R(room_number);
      if (!(R(wall_top + r) & 0xF0)) { W(wall_top + r, 0); W(twin_bottom_above + r, 0); }
      if (!(R(wall_bottom + r) & 0xF0)) { W(wall_bottom + r, 0); W(twin_top_below + r, 0); }
      if (!(R(wall_right + r) & 0xF0)) { W(wall_right + r, 0); W(twin_left_right + r, 0); }
      if (!(R(wall_left + r) & 0xF0)) { W(wall_left + r, 0); W(twin_right_left + r, 0); }
      go('lose_life');
    }

    // ---- the player's turn, once in 192 calls of main_loop's counter
    function* player_tick() {
      yield { cp: 0x45C0 };
      W(turn_delay, 0xC0);
      if (R(sprite_bg_hits) & 1) go('lose_life');
      if (R(leave_flag)) go('leave_room');
      if (R(wall_request) === 0xFF) damage_wall();
      yield { cp: 0x45DD };
      yield* run_creatures();
      const g = R(object_gravity), y = g >> 1;
      let c = g & 1;
      if (!dec(walk_anim_wait)) { W(walk_anim_wait, 0x0A); c = animate_player(y); }
      if (R(turn_frames)) return c;
      if (!R(fall_speed) && rd(0xDC00) & 0x10 && !(R(stick_away + y) & rd(0xDC00))) {
        W(object_gravity, (R(object_gravity) + 4) & 7);
        W(ground_state, 0); W(leave_flag, 0);
      }
      W(walk_facing, 0);
      // each way the stick can walk the player along his wall: the carry the last CMP leaves, or
      // the one jump_turn leaves
      const walk = (table, move, facing) => {
        const b = R(table + y);
        if (b === 0xFF) return 1;
        W(stick_value, b);
        if (b & rd(0xDC00)) return 0;
        move();
        const j = jump_turn();
        W(walk_facing, facing);
        return j === undefined ? 0 : j;
      };
      walk(stick_walk_up, () => dec(object_y), 8);
      walk(stick_walk_down, () => inc(object_y), 4);
      W(half_step, dec(half_step) & 1);
      walk(stick_walk_left, () => { if (R(half_step)) dec(object_x); }, 4);
      return walk(stick_walk_right, () => { if (R(half_step)) inc(object_x); }, 8);
    }
    // in flight with fire held: the speed becomes drift and the stick picks the new wall; returns
    // the carry its compares leave, or undefined when it leaves the carry alone
    function jump_turn() {
      if (!R(fall_speed) || R(ground_state)) return undefined;
      if (rd(0xDC00) & 0x10) return undefined;
      W(drift_x, 0); W(drift_y, 0);
      const g = R(object_gravity), f = R(fall_speed);
      let c;
      if (g === 0) W(drift_y, f ^ 0xFF);
      else if (g === 2) { W(drift_x, f); c = 1; }
      else if (g === 4) { W(drift_y, f); c = 1; }
      else { W(drift_x, f ^ 0xFF); c = g >= 4 ? 1 : 0; }
      W(ground_state, 0xFF); W(fall_speed, 0xFF);
      W(object_gravity, R(gravity_by_stick + R(stick_value)));
      return c;
    }
    // the player's frame; returns the carry it leaves
    function animate_player(y) {
      const x = R(player_frame_sets + y);
      const t = R(turn_frames);
      if (t) {
        let a;
        if (t & 0x80) {
          inc(turn_frames);
          a = R(turn_frames);                                   // INC, then LDA: two reads
          if (a === 0x83) { W(turn_frames, 3); a = 3; }
          a &= 3;
        } else { dec(turn_frames); a = R(turn_frames); }
        const s = a + R(player_frames + x);
        W(0x07F8, s & 255);
        return s >> 8;
      }
      const g = R(ground_state);
      if (g !== 1) { W(0x07F8, R(player_frames_plus1 + x)); return g >= 1 ? 1 : 0; }
      if (!R(walk_facing)) { W(0x07F8, R(player_frames_plus1 + x)); return 1; }
      W(walk_phase, (R(walk_phase) + 1) & 3);
      const s = ((x + R(walk_phase)) & 255) + R(walk_facing);
      W(0x07F8, R(player_frames + (s & 255)));
      return s >> 8;
    }
    // the main loop: JSR player_tick for ever, whose counter lets the turn through once in 192
    // calls. Everything else runs in the interrupt, so the counting is the time the interrupt leaves
    function* main_loop() {
      for (;;) {
        const v = R(turn_delay) || 256;
        if (v > 1) { W(turn_delay, 1); yield { cycles: (v - 1) * 22 }; }
        W(turn_delay, 0);
        yield { cycles: 14 };
        P.C = yield* player_tick();
      }
    }

    // ---- a new game, a life, a room
    function* restart_program() {
      yield { cp: 0x4032 };
      W(room_number, R(start_room_byte));
      W(lives, R(start_lives_byte));
      wr(0xD01B, 0xFF);
      // new_game
      sei();
      for (let x = 0; x < 0x11; x++) W(item_flags + x, 0);
      build_map_walls();
      W(west_count, 0); W(north_count, 0); W(goats_found, 0); W(goats_done, 0);
      yield { cycles: 0 };
      yield* title_screen();
      draw_panel();
      const d = R(drain_rates + R(difficulty));
      W(drain_count, d); W(drain_rate, d);
      yield* start_life();
    }
    function* start_life() {
      yield { cp: 0x42AD };
      W(object_gravity, 4); sei();
      fill_strength();
      W(player_frame_base, 0xE1); W(object_x, 0x80); W(object_y, 0x78); W(bar_column, 0x0A);
      yield* enter_room();
    }
    function* enter_room() {
      yield { cp: 0x42C9 };
      sei();
      for (let x = 0x17; x; x--) W(0x044F + x, 0x20);
      draw_room_walls();
      load_room();
      draw_lives();
      W(0x041F, 0x30); W(0x041E, 0x30);
      let y = R(room_clock + R(room_number));
      if (y && y !== 0xFF) {
        do {
          if (inc(0x041F) === 0x3A) { W(0x041F, 0x30); inc(0x041E); }
          y--;
        } while (y);
      }
      W(0x041A, (R(north_count) + 0x30) & 255);
      W(0x0442, (R(west_count) + 0x30) & 255);
      make_room_rhythm(0);
      free_slots_from_x(1);
      W(object_wide, 0); W(object_multicolour, 0); W(object_tall, 0); W(leave_flag, 0); W(landed_bits, 0);
      for (let x = 1; x < 8; x++) {
        W(object_on + x, 0); W(object_falls + x, 0); W(fall_speed + x, 0); W(slot_life + x, 0); W(slot_shot_flag + x, 0);
        W(item_flags + x, R(item_flags + x) & (0xF0)); W(goat_item_flags + x, R(goat_item_flags + x) & (0xF0));
        W(type_spawn_timer + x, 1); W(type_spawn_timer, 1);
        W(spare_flag, 0);
      }
      W(item_flags, R(item_flags) & (0xF0));
      W(0x07F8, R(player_frame_base));
      W(object_on, 1); W(object_falls, 1); wr(0xD027, 1);
      W(death_phase, 0); W(walk_anim_wait, 4); W(drift_decay, 2); W(fall_delay_reload, 3);
      W(fall_speed, 0); W(drift_x, 0); W(drift_y, 0); W(turn_frames, 0);
      rd(0xD01F); rd(0xD01E);
      W(fall_delay, 3);
      reset_room_state();
      place_sprites();
      yield { cycles: 0 };
      yield* play_arrival(14, 1);
      W(hit_bits, 0); W(hitting_shots, 0); W(touched_bits, 0); W(sprite_bg_hits, 0); W(sprite_hits, 0);
      cli();
      P.C = 0;
      yield* main_loop();
    }
    // the arrival's falling sweep, a busy loop that steps the player's colour; y and c are the Y
    // register and the carry place_sprites leaves (14 and 1)
    function* play_arrival(y, c) {
      wr(0xD404, 8);
      wr(0xD404, 0x11);
      for (let x = 0xC0; x; x--) {
        const n = y || 256;
        for (let k = 0; k < n; k++) rmw(0xD027, (v) => v + 1);
        y = 0;
        const a1 = ((x << 1) | c) & 255, c1 = x >> 7;
        const a2 = ((a1 << 1) | c1) & 255; c = a1 >> 7;
        wr(0xD401, a2 ^ 0xC3);
        yield { cycles: 11 * n - 1 + 17 };
      }
      wr(0xD404, 8); wr(0xD027, 1);
      rd(0xD01E); rd(0xD01F);
      start_zap();
    }
    // through an open portal: the burst, the room marked done, a rising sweep, then the next room
    function* leave_room() {
      yield { cp: 0x4B5F };
      W(player_frame_base, R(0x07F8));
      for (let x = 0; x < 8; x++) {
        W(object_x + x, R(object_x));
        const y = R(object_y); W(object_y + x, y); W(saved_player_y, y);
        W(object_on + x, R(object_bit + x));
        W(piece_frame + x, 0);
        W(piece_dx + x, R(burst_dx + x)); W(piece_dy + x, R(burst_dy + x));
      }
      const r = R(room_number);
      if (!R(room_clock + r)) W(room_clock + r, 0xFF);
      W(explosion_step, 0); W(explosion_period, 1); W(explosion_wait, 1);
      W(saved_index, 0x10);
      W(death_phase, 2);
      silence_sid();
      W(fade_volume, 0x0F);
      wr(0xD404, 0x21);
      let y = 0;
      do {
        for (let x = 0xC0; x < 0x100; x++) {
          wr(0xD401, x); wr(0xD418, R(fade_volume));
          const n = y || 256; y = 0;
          yield { cycles: 5 * n - 1 + 16 };
        }
        yield { cycles: 10 };
      } while (dec(fade_volume));
      const d = R(object_gravity) >> 1;
      W(room_number, (R(room_number) + R(room_step + d)) & 255);
      W(west_count, (R(west_step + d) + R(west_count)) & 255);
      W(north_count, (R(north_step + d) + R(north_count)) & 255);
      W(object_y, R(saved_player_y));
      if (R(arrival_y + d)) W(object_y, R(arrival_y + d));
      if (R(arrival_x + d)) W(object_x, R(arrival_x + d));
      yield* enter_room();
    }

    // ---- a life lost: the flashes and the noise sweep, the explosion, then the next life or the end
    function* lose_life() {
      yield { cp: 0x47FD };
      W(death_phase, 1); W(flash_count, 0x18);
      silence_sid();
      wr(0xD405, 0xF0); wr(0xD406, 0xF0); wr(0xD401, 0x20); wr(0xD40F, 0x14); wr(0xD404, 0x13);
      W(death_sweep_delay, 0); wr(0xD412, 0);
      let d;
      do {
        for (let x = 0xF0; x; x--) {
          wr(0xD401, x);
          const n = R(death_sweep_delay) || 256;                 // LDY: a read each turn
          yield { cycles: 5 * n + 12 };
        }
        d = (R(death_sweep_delay) - 0x10) & 255;                 // LDA, SBC, STA, BNE
        W(death_sweep_delay, d);
        yield { cycles: 17 };
      } while (d);
      silence_sid();
      // scatter_player
      for (let x = 0; x < 8; x++) {
        W(object_x + x, R(object_x)); W(object_multicolour + x, 0); W(object_y + x, R(object_y));
        W(object_on + x, R(object_bit + x));
        W(piece_dx + x, (next_random() & 3) | 1);
        const d = (next_random() & 7) | 1;
        W(piece_dy + x, d); W(piece_frame + x, d);
        if (!(next_random() & 1)) W(piece_dx + x, R(piece_dx + x) ^ (0xFF));
        if (!(next_random() & 1)) W(piece_dy + x, R(piece_dy + x) ^ (0xFF));
      }
      W(death_phase, 2);
      wr(0xD020, 0); wr(0xD021, 0);
      yield { cycles: 0 };
      for (let x = 0x0F; x; x--) {
        wr(0xD405, 0); wr(0xD404, 0x81); wr(0xD401, (x + 2) & 255); wr(0xD418, x);
        for (let k = 0x40; k; k--) yield { cycles: 256 * 5 - 1 + 5 };
      }
      silence_sid();
      if (!dec(lives)) {
        W(0x046F, 0x30);
        check_best_score();
        go('game_over');
      }
      draw_lives();
      sei();
      go('start_life');
    }

    // ---- the title
    function* title_screen() {
      for (;;) {
        try {
          yield { cp: 0xC800 };
          sei();
          build_map_walls();
          clear_play_area();
          draw_room_walls();
          make_room_rhythm(1);
          W(strobe_off, 0); W(demo_rooms, 0x0E);
          for (let x = 0; x < 0x10; x++) { W(0x054C + x, R(logo_row_1 + x)); W(0x0574 + x, R(logo_row_2 + x)); }
          W(frozen_flag, 1); W(difficulty, 2); W(game_running, 0xFF);
          write_title_text();
          show_title_sprites();
          yield { cycles: 0 };
          cli();
          yield* title_loop();
          W(bomb_bursts, 2); W(flash_colour, 1); W(room_number, 0);
          return;
        } catch (e) { if (!(e instanceof Goto) || e.to !== 'title_screen') throw e; }
      }
    }
    function write_title_text() {
      for (let x = 0; x < 0x14; x++) {
        W(0x05EA + x, R(press_fire_text + x)); W(0x063A + x, R(strobo_text + x)); W(0x068A + x, R(difficulty_text + x));
      }
      for (let x = 0; x < 0x22; x++) {
        W(0x04CB + x, R(best_game_text + x)); W(0x0773 + x, R(copyright_text + x)); W(0x06D3 + x, R(created_by_text + x));
      }
    }
    function show_title_sprites() {
      free_slots_from_x(0);
      W(object_on, 1); wr(0xD027, 1); wr(0xD028, 1);
      W(slot1_on, 2); W(walker_on, 4);
      W(object_y, 0x70); W(slot1_y, 0x70); W(walker_y, 0xC0);
      W(object_x, 0x20); W(walker_x, 0x20); W(slot1_x, 0x90);
      W(0x07F9, 0xC0); W(0x07F8, 0xC4); wr(0xD029, 8); W(0x07FA, 0xB8);
    }
    // the title's sprites one step on, after a wait of two counts of 256
    function* animate_title() {
      // INC, then LDA: two reads of each
      inc(0x07F8); if (R(0x07F8) === 0xC8) W(0x07F8, 0xC4);
      inc(0x07F9); if (R(0x07F9) === 0xC4) W(0x07F9, 0xC0);
      yield { cycles: 2 * (256 * 5 - 1 + 5) + 40 };
      W(walker_step, R(walker_step) ^ (1));
      if (!R(walker_way)) {
        W(0x07FA, (R(walker_step) + 0xB8) & 255);
        inc(walker_x); if (R(walker_x) === 0x98) W(walker_way, R(walker_way) ^ (1));
      } else {
        W(0x07FA, (R(walker_step) + 0xBA) & 255);
        dec(walker_x); if (R(walker_x) === 0x14) W(walker_way, R(walker_way) ^ (1));
      }
    }
    // one pass of the title: returns on the fire button; F1 the strobe, F3 the difficulty, any
    // other key a flash and a rhythm made from its code
    function* title_loop() {
      for (;;) {
        yield { cp: 0xC8DE };
        yield* animate_title();
        next_random();
        if (!dec(game_running)) yield* attract_demo();
        if (!(rd(0xDC00) & 0x10)) return;
        const k = R(kernal_last_key);
        if (k !== 0x40) {
          W(game_running, 0xFF);
          W(flash_colour, next_random());
          W(bomb_bursts, (next_random() & 7) | 1);
          W(flash_count, (next_random() & 0x1F) | 1);
          let a = k, c;
          if (k === 4) {
            W(strobe_off, R(strobe_off) ^ (0xFF));
            if (!R(strobe_off)) { W(0x0646, 0x20); W(0x0647, 5); W(0x0648, 0x0E); a = 0x0E; }
            else { W(0x0646, 4); wr(0xDA46, 1); W(0x0647, 9); W(0x0648, 0x13); a = 0x13; }
            c = 1;
          } else if (k === 5) {
            const base = R(difficulty) === 2 ? hard_copy_base : easy_copy_base;
            W(difficulty, R(difficulty) === 2 ? 3 : 2);
            for (let x = 4; x; x--) W(0x0699 + x, R(base + x));
            a = R(base + 1);
            c = 1;
          } else c = k >= 5 ? 1 : 0;
          a &= 0x3F;
          W(room_number, a); W(title_room, a);
          make_room_rhythm(c);
          start_zap();
          P.C = 1;
          yield { cycles: 0x30 * 1280 + 255 * 5 };
        } else {
          P.C = 1;
          yield { cycles: 0x30 * 1280 };
        }
      }
    }
    // the attract demo: thirteen random rooms of 0-98, the creatures let loose in each for 256
    // turns; a key or the fire button goes back to the title
    function* attract_demo() {
      for (;;) {
        yield { cp: 0xCB01 };
        const a = next_random();
        if (a & 0x80 || !((a - 0x63) & 0x80)) continue;
        W(room_number, a);
        if (!dec(demo_rooms)) go('title_screen');
        W(frozen_flag, 0);
        free_slots_from_x(0);
        sei();
        clear_for_demo();
        load_room();
        yield { cycles: 0 };
        cli();
        do {
          yield { cp: 0xCB29 };
          yield* run_creatures();
          for (let x = 3; x; x--) {
            yield { cycles: 256 * 5 + 10 };
            if (R(kernal_last_key) !== 0x40) go('title_screen');
            if (!(rd(0xDC00) & 0x10)) go('title_screen');
          }
        } while (dec(demo_time));
      }
    }
    function clear_for_demo() {
      for (let x = 0x17; x; x--) W(0x044F + x, 0x20);
      for (let x = 0; x < 8; x++) {
        W(object_on + x, 0); W(object_falls + x, 0); W(fall_speed + x, 0); W(slot_life + x, 0);
        W(item_flags + x, 0); W(goat_item_flags + x, 0); W(object_gravity + x, 0);
        W(type_spawn_timer + x, 1); W(type_spawn_period + x, 1);
      }
      W(death_phase, 0);
    }

    // ---- the endings
    function* game_over() {
      yield { cp: 0xCA58 };
      sei();
      clear_play_area();
      W(frozen_flag, 1);
      show_title_sprites();
      for (let x = 0; x < 0x14; x++) {
        W(0x054A + x, R(game_over_line_1 + x)); W(0x059A + x, R(game_over_line_2 + x)); W(0x05EA + x, R(game_over_line_3 + x));
      }
      wr(0xD404, 8);
      yield { cycles: 0 };
      cli();
      W(sweep_pitch, 0x10); wr(0xD401, 0x10); wr(0xD405, 0x0E); wr(0xD406, 0); wr(0xD404, 0x21);
      let x = 0;
      do {
        yield* animate_title();
        W(sweep_pitch, (R(sweep_pitch) + 0x51) & 255);
        wr(0xD401, R(sweep_pitch));
        yield { cycles: 0x0C * 1280 + 30 };
        x = (x - 1) & 255;
      } while (x);
      go('restart_program');
    }
    function* game_won() {
      yield { cp: 0xCB88 };
      W(flash_count, 0x30); W(frozen_flag, 1);
      for (let x = 8; x; x--) wr(0xD026 + x, 0x0B);
      for (let x = 0; x < 0x14; x++) {
        W(0x054A + x, R(won_line_1 + x)); W(0x059A + x, R(won_line_2 + x)); W(0x05EA + x, R(won_line_3 + x));
      }
      start_zap();
      // a point at a time: 256 for each of twice the lives plus five
      let n = ((5 + R(lives)) << 1) & 255;
      do {
        for (let k = 0; k < 256; k++) { add_digit(7); yield { cycles: 64 * 5 + 60 }; }
        n = (n - 1) & 255;
      } while (n);
      wr(0xD405, 0x0E); W(flash_count, 0x50); wr(0xD404, 8);
      for (let x = 0; x < 0x14; x++) { W(0x063A + x, R(won_final_line + x)); wr(0xDA3A + x, 1); }
      W(arpeggio_offset, 0); W(zap_step, 0); wr(0xD404, 0x21);
      do {
        for (let x = 5; x; x--) {
          wr(0xD400, R(arpeggio_lo + x));
          wr(0xD401, (R(arpeggio_hi + x) + R(arpeggio_offset)) & 255);
          for (let k = 0x18; k; k--) { yield { cycles: 256 * 5 + 20 }; W(flash_colour, next_random()); }
        }
        W(arpeggio_offset, (R(arpeggio_offset) + 4) & 255);
      } while (R(arpeggio_offset) !== 0xC0);
      silence_sid();
      check_best_score();
      go('restart_program');
    }
    // a better score is kept with its rooms; 00 rooms with a best score shows as 100
    function check_best_score() {
      for (let x = 0; x < 7; x++) {
        const a = R(0x0406 + x), b = R(best_score + x);
        if (a === b) continue;
        if ((a - b) & 0x80) return;
        for (let k = 0; k < 7; k++) W(best_score + k, R(0x0406 + k));
        W(best_hundreds, 0x20);
        W(best_rooms, R(0x0446));
        W(best_rooms_units, R(0x0447));
        if (R(0x0447) === R(best_rooms) && R(0x0447) === 0x30) W(best_hundreds, 0x31);
        return;
      }
    }

    // ---- the start: copy_and_start, start_game, install_interrupts
    function* start() {
      P.cpuPort = 0x36;                                          // program_start, the SYS
      for (let x = 0x18; x; x--) W(0x07FF + x, R(sprite_row_bytes + x));
      wr(0xD020, 0); wr(0xD021, 0);
      W(frozen_flag, 0);
      P.cpuPort = 0x36;
      W(difficulty, 2);
      wr(0xD418, 0x0F);
      build_row_tables();
      silence_sid();
      clear_whole_screen();
      // install_interrupts
      sei();
      W(0x0314, 0x84); W(0x0315, 0x40); W(0x0318, 0x45); W(0x0319, 0x40);
      W(0x0291, 0x80);
      wr(0xDC0D, 0x7F); wr(0xD01A, 1); wr(0xD019, 0x81);
      wr(0xD011, rd(0xD011) | 0x80); wr(0xD012, 1);
      cli();
      for (let x = 0x10; x; x--) W(nmi_return + x, 0xFF);
      draw_panel();
      yield { cycles: 0 };
    }

    // every routine, counted as it is called while P.onCall(name, args) is set: the page's clock
    // charges each call its cost (anc-play.js), and test_play.js --cost fits those costs to the
    // game's cycles.
    // The handler's own two (frame_interrupt, frame_body) are its base cost
    const GEN = Object.getPrototypeOf(function* () {}).constructor;
    const counted = (name, f) => (f instanceof GEN
      ? function* (...a) { if (P.onCall) P.onCall(name, a); return yield* f.apply(this, a); }
      : function (...a) { if (P.onCall) P.onCall(name, a); return f.apply(this, a); });
    const ROUTINES = {
      next_random, build_row_tables, point_at_cell, read_cell, write_cell, clear_whole_screen,
      write_brick, draw_room_walls, draw_openings, draw_wall_lights, draw_wall_light, draw_minimap,
      draw_map_cell, roll_wall_strength, build_map_walls, place_locks, place_sprites,
      free_slots_from_x, clear_play_area, next_source, next_dest, load_room, step_source,
      unpack_from_source, unpack_sprites, silence_sid, hit_snare, hit_bass_drum, play_drums,
      make_room_rhythm, play_ping, start_zap, sound_effects, run_player_flash, flash_screen,
      colour_panel, colour_bricks, colour_help, animate_portals, drift_specks, put_speck,
      shake_screen, shake_screen_rest, death_frame, scatter_frame, add_unless_high,
      move_all_objects, negate, move_creature, expire_on_bounce, solid, count_opening,
      probe_wall_contact, fall_toward_wall, landed_on_wall, request_wall_damage, apply_drift,
      check_shot, box_test, find_touches, check_touch, read_fire, spawn_creature, check_item_flag,
      start_on_type, become_type, random_speeds, special_start, aim_shot, read_stick_bit,
      animate_creature, count_down_life, remove_creature, life_ended_special, chase_speed,
      wait_turns, wait_above_player, wait_beside_player, check_landing, touch_creature,
      resolve_shots, collect_item, take_goat, open_locks, add_points, add_digit, hurt_player,
      drain, drain_strength, refill_strength, fill_strength, tick_room_clock, count_room_done,
      draw_lives, draw_panel, damage_wall, redraw_wall_state, reset_room_state, run_creatures,
      read_keys, wait_key_up, wait_key_down, show_help, keep_solid_char, write_help, set_off_bomb,
      player_tick, jump_turn, animate_player, main_loop, restart_program, start_life, enter_room,
      play_arrival, leave_room, lose_life, title_screen, write_title_text, show_title_sprites,
      animate_title, title_loop, attract_demo, clear_for_demo, game_over, game_won,
      check_best_score, start };
    for (const k of Object.keys(ROUTINES)) ROUTINES[k] = counted(k, ROUTINES[k]);
    ({
      next_random, build_row_tables, point_at_cell, read_cell, write_cell, clear_whole_screen,
      write_brick, draw_room_walls, draw_openings, draw_wall_lights, draw_wall_light, draw_minimap,
      draw_map_cell, roll_wall_strength, build_map_walls, place_locks, place_sprites,
      free_slots_from_x, clear_play_area, next_source, next_dest, load_room, step_source,
      unpack_from_source, unpack_sprites, silence_sid, hit_snare, hit_bass_drum, play_drums,
      make_room_rhythm, play_ping, start_zap, sound_effects, run_player_flash, flash_screen,
      colour_panel, colour_bricks, colour_help, animate_portals, drift_specks, put_speck,
      shake_screen, shake_screen_rest, death_frame, scatter_frame, add_unless_high,
      move_all_objects, negate, move_creature, expire_on_bounce, solid, count_opening,
      probe_wall_contact, fall_toward_wall, landed_on_wall, request_wall_damage, apply_drift,
      check_shot, box_test, find_touches, check_touch, read_fire, spawn_creature, check_item_flag,
      start_on_type, become_type, random_speeds, special_start, aim_shot, read_stick_bit,
      animate_creature, count_down_life, remove_creature, life_ended_special, chase_speed,
      wait_turns, wait_above_player, wait_beside_player, check_landing, touch_creature,
      resolve_shots, collect_item, take_goat, open_locks, add_points, add_digit, hurt_player,
      drain, drain_strength, refill_strength, fill_strength, tick_room_clock, count_room_done,
      draw_lives, draw_panel, damage_wall, redraw_wall_state, reset_room_state, run_creatures,
      read_keys, wait_key_up, wait_key_down, show_help, keep_solid_char, write_help, set_off_bomb,
      player_tick, jump_turn, animate_player, main_loop, restart_program, start_life, enter_room,
      play_arrival, leave_room, lose_life, title_screen, write_title_text, show_title_sprites,
      animate_title, title_loop, attract_demo, clear_for_demo, game_over, game_won,
      check_best_score, start } = ROUTINES);
    P.onCall = null;

    // the whole program: the jumps that reset the stack are throws, caught here
    P.program = function* () {
      let to = 'start';
      for (;;) {
        try {
          if (to === 'start') { yield* start(); to = 'restart_program'; }
          if (to === 'restart_program') yield* restart_program();
          else if (to === 'start_life') yield* start_life();
          else if (to === 'lose_life') yield* lose_life();
          else if (to === 'leave_room') yield* leave_room();
          else if (to === 'game_over') yield* game_over();
          else if (to === 'game_won') yield* game_won();
          else if (to === 'crash') { P.crashed = true; return; }
          throw new Error('the program ran off the end of ' + to);
        } catch (e) {
          if (!(e instanceof Goto)) throw e;
          to = e.to;
        }
      }
    };
    P.CHECKPOINTS = [0x45C0, 0x45DD, 0x42AD, 0x42C9, 0x4032, 0x47FD, 0x4B5F, 0x5E6B, 0x5F5A,
      0xC800, 0xC8DE, 0xCB01, 0xCB29, 0xCA58, 0xCB88];

    P.parts = { next_random, build_row_tables, read_cell, write_cell, clear_whole_screen, draw_room_walls,
      draw_openings, draw_wall_lights, draw_minimap, build_map_walls, place_locks, place_sprites,
      free_slots_from_x, clear_play_area, load_room, unpack_sprites };
    Object.assign(P.parts, { frame_body, run_creatures, player_tick, read_keys, spawn_creature, become_type,
      move_all_objects, make_room_rhythm, play_drums, sound_effects, damage_wall, add_points, hurt_player,
      count_room_done, check_best_score, write_help, animate_player, jump_turn, apply_drift, title_loop,
      enter_room, start_life, scnkey: () => scnkey(rd, wr), kernal: () => kernal(rd, wr) });
    return P;
  }
  return { create, kernal, scnkey, Goto, KERNAL_E000 };
})();
if (typeof module === 'object' && module.exports) module.exports = globalThis.AncipitalPort;
