// The raster interrupt and what it runs. irq_handler takes turns between line 57 (the top split:
// the play screen, its scroll and colours, then the sound and the controls) and line 153 (the
// bottom split: the panel, then the ball's whole frame, move_ball, with the scroll of the play
// area and the new column drawn from the map, which starts the moving objects).
(function (root) {
'use strict';
(root.PowerGroups = root.PowerGroups || {}).irq = function (P) {
const M = P.M, io = P.io, Z = P.Z, T = P.T, N = P.N;
const ind = P.ind, rd = P.rd, wr = P.wr;

// The interrupt (irq_handler, $1244), reached through the KERNAL's way in through $0314.
P.irq_handler = function () {
  io.write(0xFF09, io.read(0xFF09));
  if (io.read(0xFF0B) >= 0x80) { P.irq_bottom_split(); return; }
  io.write(0xFF15, 0x80);
  P.set_screen_and_mode({ a: M[Z.fine_scroll] | 0x90, y: 0x0F });
  io.write(0xFF16, 0xD2);
  io.write(0xFF17, 0xF7);
  M[Z.top_split_flag] = 0x01;
  P.run_sound_effects();
  io.write(0xFF0B, 0x99);
};

// The bottom split (irq_bottom_split, $1280): the panel, then the ball's frame.
P.irq_bottom_split = function () {
  io.write(0xFF16, 0xC6);
  io.write(0xFF17, 0x86);
  P.set_screen_and_mode({ a: 0x98, y: 0x27 });
  io.write(0xFF15, 0xA6);
  M[Z.frame_flag] = 0x01;
  P.move_ball();
  io.write(0xFF0B, 0x39);
};

P.set_screen_and_mode = function (r) { io.write(0xFF14, r.y); io.write(0xFF07, r.a); };

// The controls: port 2's stick, ESC and SPACE (read_controls, $1010).
P.read_controls = function () {
  io.write(0xFF08, 0xFD);
  const a = io.read(0xFF08);
  let x = 0, y = 0;
  if (!(a & 1)) y--;
  if (!(a & 2)) y++;
  if (!(a & 4)) x--;
  if (!(a & 8)) x++;
  M[Z.joy_dx] = x & 0xFF;
  M[Z.joy_dy] = y & 0xFF;
  M[Z.joy_fire] = ((a >> 4) & 0x08) ^ 0x08;
  M[Z.key_esc] = P.read_key_column_4({ a: 0xBF }).a;
  M[Z.key_space] = P.read_key_column_4({ a: 0x7F }).a;
};

P.read_key_column_4 = function (r) {
  io.write(0xFD30, r.a);
  io.write(0xFF08, r.a);
  return { a: (io.read(0xFF08) & 0x10) ^ 0x10 };
};

// The two voices' effects, through the JSRs whose low bytes the game writes from its table.
const SOUND = { 0x15C1: 'bounce_sound_frame', 0x15E2: 'beep_sound_frame', 0x161F: 'jingle_frame',
  0x165C: 'noise_sweep_frame', 0x159A: 'start_bounce_sound', 0x15B1: 'start_beep', 0x15ED: 'start_jingle',
  0x15FF: 'start_noise_sweep' };
function jsr(op) {
  const a = M[op] | M[op + 1] << 8, name = SOUND[a];
  if (!name) throw new Error('a JSR to $' + a.toString(16).toUpperCase() + ', which the port has no routine for');
  P[name]();
}
P.run_sound_effects = function () {
  P.read_controls();
  let e = M[Z.voice1_effect];
  if (e) {
    if (e & 0x80) P.start_voice1_effect({ a: e });
    else { M[0x10DE] = M[T.sound_table_base + e]; jsr(0x10DE); }
  }
  e = M[Z.voice2_effect];
  if (!e) return;
  if (e & 0x80) { P.start_voice2_effect({ a: e }); return; }
  M[0x10EE] = M[0x11B6 + e];
  jsr(0x10EE);
};
P.start_voice1_effect = function (r) {
  const x = r.a & 3;
  M[Z.voice1_effect] = x;
  M[0x11A3] = M[0x11B8 + x];
  jsr(0x11A3);
};
P.start_voice2_effect = function (r) {
  const x = r.a & 3;
  M[Z.voice2_effect] = x;
  M[0x11B2] = M[0x11BA + x];
  jsr(0x11B2);
};
P.start_bounce_sound = function () {
  io.write(0xFF12, 0xC0);
  io.write(0xFF0E, 0x00);
  P.add_sound_bits({ a: 0x1F });
};
P.add_sound_bits = function (r) { io.write(0xFF11, r.a | io.read(0xFF11)); };
P.start_beep = function () {
  io.write(0xFF12, 0xC3);
  io.write(0xFF0E, M[Z.voice1_pitch]);
  P.add_sound_bits({ a: 0x1F });
};
P.bounce_sound_frame = function () {
  io.write(0xFF0E, (io.read(0xFF0E) + 7) & 0xFF);
  if (!(io.read(0xFF11) & 0x0F)) { P.stop_voice1(); return; }
  P.rmw(0xFF11, v => v - 1);
};
P.stop_voice1 = function () {
  M[Z.voice1_effect] = 0;
  io.write(0xFF11, io.read(0xFF11) & 0xEF);
};
P.beep_sound_frame = function () {
  if (!(io.read(0xFF11) & 0x0F)) { P.stop_voice1(); return; }
  P.rmw(0xFF11, v => v - 1);
};
P.start_jingle = function () {
  M[Z.voice2_count] = 0xFF;
  io.write(0xFF10, 0x7F);
  io.write(0xFF0F, 0x42);
  P.voice2_square_on();
};
P.start_noise_sweep = function () {
  M[Z.voice2_count] = M[Z.noise_step];
  io.write(0xFF0F, 0xF3);
  io.write(0xFF10, 0xF3);
  io.write(0xFF11, (0x4F | io.read(0xFF11)) & 0x5F);
};
P.voice2_square_on = function () { io.write(0xFF11, io.read(0xFF11) | 0x2F); };
P.jingle_frame = function () {
  if (io.read(0xFF11) & 0x0F) { P.rmw(0xFF11, v => v - 1); return; }
  const c = M[Z.voice2_count] = (M[Z.voice2_count] + 1) & 0xFF;
  if (c >= 6) { P.stop_voice2(); return; }
  io.write(0xFF0F, M[T.jingle_notes + c]);
  io.write(0xFF11, io.read(0xFF11) | M[T.jingle_lengths + c]);
};
P.stop_voice2 = function () {
  M[Z.voice2_effect] = 0;
  io.write(0xFF11, io.read(0xFF11) & 0x1F);
};
P.noise_sweep_frame = function () {
  if (!(io.read(0xFF11) & 0x0F)) { P.stop_voice2(); return; }
  P.rmw(0xFF11, v => v - 1);
  io.write(0xFF0F, (io.read(0xFF0F) - M[Z.voice2_count]) & 0xFF);
  M[Z.voice2_count] = (M[Z.voice2_count] - M[Z.noise_step]) & 0xFF;
};

// The ball's frame (move_ball, $14B9).
P.move_ball = function () {
  if (!(M[Z.play_state] & 0x80)) P.restore_ball_background();
  if (M[Z.freeze_request]) P.freeze_play();
  P.apply_scroll();
  M[Z.scroll_request] = 0;
  if (!(M[Z.play_state] & 0x80)) {
    M[Z.step_count] = M[Z.ball_dx];
    while (M[Z.step_count]) {
      if (M[Z.step_count] & 0x80) { P.move_ball_left_shift(); M[Z.step_count] = (M[Z.step_count] + 1) & 0xFF; }
      else { P.move_ball_right_shift(); M[Z.step_count]--; }
    }
    M[Z.step_count] = M[Z.ball_dy];
    while (M[Z.step_count]) {
      if (M[Z.step_count] & 0x80) { P.move_ball_up_line(); M[Z.step_count] = (M[Z.step_count] + 1) & 0xFF; }
      else { P.move_ball_down_line(); M[Z.step_count]--; }
    }
  }
  P.scroll_ball_with_screen();
};

P.freeze_play = function () { M[Z.play_state] = 0x80; M[Z.freeze_request] = 0; };

// Puts back the nine characters under the ball (restore_ball_background, $12D2).
P.restore_ball_background = function () {
  if (M[Z.play_state] & 0x80) return;
  const r = P.load_ball_position();
  P.row_cell_ptr({ a: r.a, y: r.y });
  for (let x = 8; x >= 0; x--) {
    const c = P.check_char_under_ball({ a: M[T.ball_under + x], x });
    wr(ind(Z.cell_ptr, c.y), c.a);
  }
};
P.load_ball_position = function () { return { a: M[Z.ball_col], y: M[Z.ball_row] }; };
P.row_cell_ptr = function (r) {
  const s = r.a + M[T.row_addr_lo + r.y];
  M[Z.cell_ptr] = s & 0xFF;
  M[Z.cell_ptr + 1] = (M[T.row_addr_hi + r.y] + (s >> 8)) & 0xFF;
};
P.check_char_under_ball = function (r) {
  const y = M[T.ball_cell_offsets + r.x], a = r.a;
  if (a < 0x56) return { a, y };
  if (a < 0x5A) return { a: 0x20, y };
  if (a < 0x74 || a >= 0x84) return { a, y };
  M[Z.death_flag] = 0x80;
  return { a: 0x20, y };
};

// The scroll (apply_scroll, $1053): two multicolour pixels a frame, and a character's worth moves
// the play area's twelve rows one place left and draws the new column.
const ROWS = [0x0D18, 0x0D40, 0x0D68, 0x0D90, 0x0DB8, 0x0DE0, 0x0E08, 0x0E30, 0x0E58, 0x0E80, 0x0EA8];
P.apply_scroll = function () {
  const y = (M[Z.fine_scroll] + M[Z.scroll_request]) & 0xFF;
  M[Z.fine_scroll] = y & 0x07;
  if (!(y & 0x08)) return;
  for (let x = 0; x < 0x27; x++) {
    for (const b of ROWS) M[b + x] = M[b + x + 1];
    P.shift_row_18({ x });
  }
  M[Z.level_cols] = (M[Z.level_cols] + 1) & 0xFF;
  P.draw_new_column();
};
P.shift_row_18 = function (r) { M[0x0ED0 + r.x] = M[0x0ED1 + r.x]; };

// The new column at the right edge (draw_new_column, $10FC): every third call a new block column
// from the map, its four blocks' tiles put into the four band reads' operands, and its event.
P.draw_new_column = function () {
  if (M[Z.tile_byte_index] === 0x09) {
    M[Z.tile_byte_index] = 0;
    M[Z.temp_ptr + 1] = 0x11;
    for (let x = 0; x < 4; x++) {
      M[Z.temp_ptr] = M[T.band_operand_lo + x];
      const blk = rd((M[T.map_read_ptr] | M[T.map_read_ptr + 1] << 8) + x);
      M[Z.cell_ptr] = x;
      wr(ind(Z.temp_ptr, 0), M[T.tile_ptr_lo + blk]);
      wr(ind(Z.temp_ptr, 1), M[T.tile_ptr_hi + blk]);
    }
    const lo = M[T.map_read_ptr] + 4;
    M[T.map_read_ptr] = lo & 0xFF;
    if (lo > 0xFF) M[T.map_read_ptr + 1] = (M[T.map_read_ptr + 1] + 1) & 0xFF;
    let y = 0;
    const ev = rd(ind(Z.events_ptr, 0));
    if (!(ev & 0x80)) {
      if (ev === 1) y = P.start_faller({ y }).y;
      else if (ev === 2) P.start_missile();
      else if (ev === 3) P.start_riser();
      else if (ev === 4) P.start_sinker();
      else y = P.start_meanie({ y }).y;
    }
    y++;
    if (P.advance_events_ptr({ y }).c) M[Z.events_ptr + 1] = (M[Z.events_ptr + 1] + 1) & 0xFF;
  }
  P.draw_column_rows({ x: 2 });
};
P.draw_column_rows = function (r) {
  let x = r.x;
  do {
    M[Z.cell_ptr] = x;
    const y = M[T.band_row_offsets + x], i = M[Z.tile_byte_index];
    const op = k => M[T.band_tile[k]] | M[T.band_tile[k] + 1] << 8;
    M[0x0D3F + y] = rd(op(0) + i);
    M[0x0DB7 + y] = rd(op(1) + i);
    M[0x0E2F + y] = rd(op(2) + i);
    M[0x0EA7 + y] = rd(op(3) + i);
    M[Z.tile_byte_index] = (M[Z.tile_byte_index] + 1) & 0xFF;
    x = M[Z.cell_ptr] - 1;
  } while (x >= 0);
};
P.advance_events_ptr = function (r) { return P.add_to_events_ptr({ a: r.y }); };
P.add_to_events_ptr = function (r) {
  const s = r.a + M[Z.events_ptr];
  M[Z.events_ptr] = s & 0xFF;
  return { c: s > 0xFF };
};

// The events: each starts its object at the right of the screen.
P.start_faller = function (r) {
  const y = r.y + 1;
  M[Z.faller_col] = (rd(ind(Z.events_ptr, y)) + M[Z.level_cols]) & 0xFF;
  for (let x = 0x1F; x >= 0; x--) M[T.faller_chars + x] = M[T.faller_gfx + x];
  M[Z.faller_row] = 0;
  M[Z.faller_line] = 0;
  M[Z.faller_on] = 1;
  return { y };
};
P.start_missile = function () {
  M[Z.missile_col] = (0x25 + M[Z.level_cols]) & 0xFF;
  let row = M[Z.ball_row];
  if (row < 0x04 || row >= 0x09) row = 0x07;
  M[Z.missile_row] = row;
  for (let x = 0x1F; x >= 0; x--) M[T.missile_shape + x] = M[T.missile_gfx + x];
  M[Z.missile_shift] = 0;
  M[Z.missile_on] = 1;
  M[Z.missile_new] = 1;
};
P.start_riser = function () {
  M[Z.riser_col] = P.object_start_column().a;
  M[Z.riser_row] = 0x07;
  M[Z.riser_line] = 0;
  for (let x = 0x0F; x >= 0; x--) M[T.riser_chars + x] = M[T.platform_gfx + x];
  M[Z.riser_on] = 1;
};
P.start_sinker = function () {
  M[Z.sinker_col] = P.object_start_column().a;
  M[Z.sinker_row] = 0x07;
  M[Z.sinker_line] = 0;
  for (let x = 0x0F; x >= 0; x--) M[T.sinker_chars + x] = M[T.platform_gfx + x];
  M[Z.sinker_on] = 1;
};
P.object_start_column = function () { return { a: (M[Z.level_cols] + 0x25) & 0xFF }; };
P.start_meanie = function (r) {
  M[Z.meanie_col] = (M[Z.level_cols] + 0x25) & 0xFF;
  const y = r.y + 1;
  M[Z.meanie_row] = rd(ind(Z.events_ptr, y));
  M[Z.meanie_shift] = 0;
  M[Z.meanie_drop_line] = 0;
  M[Z.meanie_falling] = 0;
  M[Z.meanie_on] = 1;
  M[Z.meanie_new] = 1;
  return { y };
};

// The ball's moves: a multicolour pixel left or right, a line up or down, in its picture of three
// columns of 24 lines at ball_shape, and a character at a time in ball_col and ball_row.
const S0 = T.ball_shape, S1 = T.ball_shape + 0x18, S2 = T.ball_shape + 0x30;
P.move_ball_left_shift = function () {
  if (M[Z.ball_x_shift] !== 0) { P.shift_ball_left_2bits(); return; }
  if (M[Z.ball_col] < 0x02) return;
  M[Z.ball_col]--;
  for (let x = 0x17; x >= 0; x--) { M[S2 + x] = M[S1 + x]; M[S1 + x] = M[S0 + x]; M[S0 + x] = 0; }
  P.shift_ball_left_2bits();
  M[Z.ball_x_shift] = 0x03;
};
P.shift_ball_left_2bits = function () {
  for (let k = 0; k < 2; k++) for (let x = 0x17; x >= 0; x--) {
    const c2 = M[S2 + x] >> 7; M[S2 + x] = (M[S2 + x] << 1) & 0xFF;
    const c1 = M[S1 + x] >> 7; M[S1 + x] = ((M[S1 + x] << 1) | c2) & 0xFF;
    M[S0 + x] = ((M[S0 + x] << 1) | c1) & 0xFF;
  }
  M[Z.ball_x_shift] = (M[Z.ball_x_shift] - 1) & 0xFF;
};
P.move_ball_right_shift = function () {
  if (M[Z.ball_col] >= 0x1B) { M[Z.scroll_request] = 0xFE; return; }
  P.move_ball_right_in_place();
};
P.move_ball_right_in_place = function () {
  if (M[Z.ball_x_shift] !== 0x04) { P.shift_ball_right_2bits(); return; }
  M[Z.ball_col] = (M[Z.ball_col] + 1) & 0xFF;
  for (let x = 0x17; x >= 0; x--) { M[S0 + x] = M[S1 + x]; M[S1 + x] = M[S2 + x]; M[S2 + x] = 0; }
  P.shift_ball_right_2bits();
  M[Z.ball_x_shift] = 0x01;
};
P.shift_ball_right_2bits = function () {
  for (let k = 0; k < 2; k++) for (let x = 0x17; x >= 0; x--) {
    const c0 = M[S0 + x] & 1; M[S0 + x] >>= 1;
    const c1 = M[S1 + x] & 1; M[S1 + x] = (M[S1 + x] >> 1) | (c0 << 7);
    M[S2 + x] = (M[S2 + x] >> 1) | (c1 << 7);
  }
  M[Z.ball_x_shift] = (M[Z.ball_x_shift] + 1) & 0xFF;
};
P.move_ball_up_line = function () {
  if (M[Z.ball_y_shift] !== 0) {
    M[Z.ball_y_shift]--;
    for (let x = 0; x < 0x17; x++) { M[S0 + x] = M[S0 + 1 + x]; M[S1 + x] = M[S1 + 1 + x]; M[S2 + x] = M[S2 + 1 + x]; }
    M[S0 + 0x17] = 0; M[S1 + 0x17] = 0; M[S2 + 0x17] = 0;
    return;
  }
  if (M[Z.ball_row] < 0x02) return;
  M[Z.ball_row]--;
  for (let x = 0x0F; x >= 0; x--) { P.copy_ball_line({ x }); M[S1 + 7 + x] = M[S1 + x]; M[S2 + 7 + x] = M[S2 + x]; }
  for (let x = 6; x >= 0; x--) { M[S0 + x] = 0; M[S1 + x] = 0; M[S2 + x] = 0; }
  M[Z.ball_y_shift] = 0x07;
};
P.copy_ball_line = function (r) { M[S0 + 7 + r.x] = M[S0 + r.x]; };
P.move_ball_down_line = function () {
  if (M[Z.ball_y_shift] !== 0x07) {
    M[Z.ball_y_shift]++;
    for (let x = 0x16; x >= 0; x--) { M[S0 + 1 + x] = M[S0 + x]; M[S1 + 1 + x] = M[S1 + x]; M[S2 + 1 + x] = M[S2 + x]; }
    M[S0] = 0; M[S1] = 0; M[S2] = 0;
    return;
  }
  if (M[Z.ball_row] >= 0x0E) return;
  M[Z.ball_row]++;
  for (let x = 0; x < 0x17; x++) { M[S0 + x] = M[S0 + 7 + x]; M[S1 + x] = M[S1 + 7 + x]; M[S2 + x] = M[S2 + 7 + x]; }
  let x = 0x17;
  do { P.clear_ball_lines({ a: 0, x }); M[S2 + x] = 0; x--; } while (x >= 0x11);
  P.check_landed_inside();
  M[Z.ball_y_shift] = 0;
};
P.clear_ball_lines = function (r) { M[S0 + r.x] = r.a; M[S1 + r.x] = r.a; };
// The ball has come down a row inside something solid (check_landed_inside, $3F57): it bounces.
P.check_landed_inside = function () {
  P.row_cell_ptr({ a: M[Z.ball_col], y: M[Z.ball_row] });
  for (let y = 0x50; y < 0x53; y++) {
    const v = rd(ind(Z.cell_ptr, y));
    if (v >= 0x50 && v < 0x61) {
      M[Z.ball_dy] = ((M[Z.ball_dy] ^ 0xFF) + 1) & 0xFF;
      M[Z.ball_dx] = M[Z.joy_dx];
      M[Z.fall_gravity] = 0;
      M[Z.gravity_tick] = 0;
      M[Z.voice1_effect] = 0x81;
      return;
    }
  }
};

// The ball kept where it was while the play area scrolls under it (scroll_ball_with_screen, $1507),
// then the start of play when the main program has asked for it, and the ball drawn.
P.scroll_ball_with_screen = function () {
  if (M[Z.scroll_request] && P.ball_right_for_scroll().a === 0x06) M[Z.ball_col]--;
  P.handle_start_request();
};
P.ball_right_for_scroll = function () { P.move_ball_right_in_place(); return { a: M[Z.fine_scroll] }; };
P.handle_start_request = function () {
  if (M[Z.start_request]) { M[Z.start_request] = 0; M[Z.play_state] = 0; }
  if (!(M[Z.play_state] & 0x80)) P.draw_ball();
};

// The ball drawn as nine characters, $47 to $4F (draw_ball, $1522): each the character under it
// with the ball's pixels and an edge round them cut out, and the ball's pixels put in.
P.draw_ball = function () {
  M[Z.step_count] = 0x47;
  const row = M[Z.ball_row];
  const s = M[Z.ball_col] + M[T.row_addr_lo + row];
  M[Z.temp_ptr] = s & 0xFF;
  M[Z.temp_ptr + 1] = (M[T.row_addr_hi + row] + (s >> 8)) & 0xFF;
  M[Z.shape_ptr] = 0x33; M[Z.shape_ptr + 1] = 0x03;
  M[Z.ball_char_ptr] = 0x38; M[Z.ball_char_ptr + 1] = 0x1A;
  for (let x = 8; x >= 0; x--) {
    const ch = rd(ind(Z.temp_ptr, M[T.ball_cell_offsets + x]));
    M[T.ball_under + x] = ch;
    const v = ch << 3;
    M[Z.cell_ptr] = v & 0xFF;
    M[Z.cell_ptr + 1] = ((v >> 8) + 0x18) & 0xFF;
    for (let y = 7; y >= 0; y--) {
      let a = rd(ind(Z.shape_ptr, y));
      if (a === 0) a = rd(ind(Z.cell_ptr, y));
      else a = ((P.ball_mask({ a, y }).a ^ 0xFF) & rd(ind(Z.cell_ptr, y))) | rd(ind(Z.shape_ptr, y));
      wr(ind(Z.ball_char_ptr, y), a);
    }
    const t = M[Z.shape_ptr] + 8;
    M[Z.shape_ptr] = t & 0xFF;
    M[Z.ball_char_ptr] = (M[Z.ball_char_ptr] + 8 + (t >> 8)) & 0xFF;
    wr(ind(Z.temp_ptr, M[T.ball_cell_offsets + x]), M[Z.step_count]);
    M[Z.step_count] = (M[Z.step_count] + 1) & 0xFF;
  }
};
P.ball_mask = function (r) {
  const s = rd(ind(Z.shape_ptr, r.y));
  M[Z.mask_temp] = ((r.a << 1) & 0xFF) | s;
  return { a: (s >> 1) | s | M[Z.mask_temp] };
};
};
})(typeof window !== 'undefined' ? window : globalThis);
