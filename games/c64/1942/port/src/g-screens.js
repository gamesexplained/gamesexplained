// The message screens ($8030-$8D47): the title, the high scores, GET READY, the bonus, a life lost and
// the name entry. Their letters are drawn into eighteen sprites, three rows of six.
(function (root) {
'use strict';
const N = root.Play1942Names;
root.Play1942Groups.screens = function (P) {
  const M = P.M, r = P.r, w = P.w, vic = P.vic, fire = () => !(P.io.ciaRead(0) & 0x10);
  const SCORE = 0x4452;

  // --- a screen of its own chain of interrupts. x is its argument, y the time a message stays; what
  // the screen returns says whether its time ran out
  P.show_overlay = function* (n, x, y) {
    M[N.fill_or_argument] = x; w(N.overlay_time_hi, y);
    M[N.scratch_a] = M[N.overlay_routines + 2 * n]; M[N.scratch_b] = M[N.overlay_routines_high + 2 * n];
    yield { cp: 0x8041 };
    for (let i = 5; i >= 0; i--) M[N.saved_sprite_colours + i] = P.io.vicRead(0x27 + i);
    M[N.saved_irq_low] = r(0xFFFE); M[N.saved_irq_high] = r(0xFFFF);
    w(N.overlay_time_lo, 0); w(N.entering_name, 0);
    return yield* [P.show_scores, P.show_title, P.enter_high_score, P.show_get_ready, P.show_stage_bonus, P.show_life_lost][n]();
  };
  P.raster_only = function* () {
    yield { cp: 0x1FE9 };
    P.io.ciaWrite(13, 0x7F);
    vic(0x11, P.io.vicRead(0x11) & 0x7F); vic(0x1A, 1);
  };
  const start = function* (handler, line, more) {
    P.sei();
    w(0xFFFE, handler); w(0xFFFF, handler >> 8);
    yield* P.raster_only();
    if (more) more();
    vic(0x12, line);
    P.cli();
  };
  P.start_play_interrupts = function* () { yield* start(0x20DC, 0xE6); };
  P.start_title_interrupts = function* () { yield* start(0x881B, 0x2F); };
  P.start_overlay_interrupts = function* (own_colours) {
    M[N.text_has_colours] = own_colours;
    yield* start(0x83DF, 0x25, () => { M[N.take_off_phase] = 0; M[N.take_off_timer] = 2; });
  };
  // a long wait for fire, in $22/$23: false when fire ended it
  const wait_for_fire = function* (time, each) {
    P.setWord(N.number_low, time);
    for (;;) {
      if (each) each();
      if (each) yield* P.wait_x(10);
      if (fire()) return false;
      if (!each) yield* P.wait_x(10);
      if (P.dec(N.number_low) === 0 && P.dec(N.number_high) === 0xFF) return true;
    }
  };

  // --- text in sprites
  P.clear_text_sprites = () => { for (const a of [N.text_sprites, N.text_sprites_2, N.text_sprites_3, N.text_sprites_4, N.text_sprites_5]) M.fill(0, a, a + 256); };
  P.clear_sprite_positions = () => { for (let x = 15; x >= 0; x--) vic(x, 0); };
  P.place_text_sprites = () => { for (let y = 0; y < 6; y++) vic(2 * y, M[N.text_sprite_x + y]); };
  // six lines of eighteen letters, two to a row of sprites
  P.draw_text_block = text => {
    P.setWord(N.scratch_a, text); M[N.row_or_length] = 6;
    for (let y = 0; y < 3; y++) for (const down of [0, 0x27]) { P.setWord(N.text_target, P.word(N.text_sprite_rows + 2 * y) + down); P.draw_text_line(); }
  };
  P.draw_text_line = () => {
    for (let s = M[N.row_or_length]; s > 0; s--) {
      for (let l = 0; l < 3; l++) { P.fetch_letter(); P.draw_letter(); }
      P.setWord(N.text_target, P.word(N.text_target) + 0x3D);
    }
    M[N.sprites_to_fill] = M[N.letters_to_fill] = 0;
  };
  P.fetch_letter = () => {
    const p = P.word(N.scratch_a), g = 0x4000 + 8 * (r(p) & 0x3F);
    P.setWord(N.scratch_a, p + 1); P.setWord(N.number_low, g);
    for (let y = 7; y >= 0; y--) M[N.glyph_buffer + y] = M[g + y];
  };
  P.draw_letter = () => {
    const to = P.word(N.text_target);
    P.setWord(N.number_low, to);
    for (let x = 0; x < 8; x++) M[to + 3 * x] = M[N.glyph_buffer + x];
    P.setWord(N.text_target, to + 1);
  };
  const wide = () => { vic(0x1D, 0x3F); vic(0x10, 0x20); P.place_text_sprites(); };
  const text_colours = (a, b, c) => { M[N.text_colour_1] = a; M[N.text_colour_2] = b; M[N.text_colour_3] = c; };

  // --- numbers
  P.to_decimal = a => { [a % 10, (a / 10 | 0) % 10, a / 100 | 0].forEach((d, x) => { M[N.decimal_digits + x] = 0x30 + d; }); M[N.decimal_rest] = 0; };
  P.percentage = (x, y) => { M[N.work_low] = y; P.multiply(x, 100); P.divide(); return M[N.number_low]; };
  P.multiply = (x, y) => P.setWord(N.number_low, x * y);
  // sixteen bits by eight, as the game does it bit by bit: a divisor of 0 gives 255
  P.divide = () => {
    let low = M[N.number_low], a = M[N.number_high], c = 0;
    const by = M[N.work_low];
    for (let x = 8; x > 0; x--) {
      const l = low << 1 | c;
      low = l & 255;
      const s = a << 1 | l >> 8, over = s > 255;
      a = s & 255; c = over || a >= by ? 1 : 0;
      if (c) a = a - by & 255;
    }
    M[N.number_low] = low << 1 | c; M[N.number_high] = a;
  };

  // --- the title: true when its time ran out
  P.show_title = function* () {
    yield* P.start_title_interrupts();
    vic(0x17, 0); vic(0x1D, 0); vic(0x20, 0); vic(0x21, 0);
    vic(0x16, P.io.vicRead(0x16) | 8);
    P.fill_play_area(0x20, 0);
    P.clear_text_sprites();
    for (let x = 0x24; x >= 0; x--) M[N.credit_colours + x] = M[N.hidden_credits + x] - 10;
    P.setWord(N.scratch_a, N.credit_colours); M[N.row_or_length] = 6;
    for (const down of [0, 0x27]) { P.setWord(N.text_target, P.word(N.text_sprite_rows) + down); P.draw_text_line(); }
    P.setWord(N.scratch_a, N.title_map);
    for (let row = 9; row < 0x19; row++) {
      const from = P.word(N.scratch_a);
      P.title_row_pointers(row);
      const to = P.word(N.cell_address);
      for (let y = 0x27; y >= 0; y--) { M[to + y] = M[from + y]; P.io.colourWrite((P.word(N.fill_or_argument) + y) & 0x3FF, 14); }
      P.setWord(N.scratch_a, from + 40);
    }
    yield* P.screen_on();
    P.setWord(N.number_low, 0x00B4);
    for (let x = 0x14; x >= 0; x--) M[N.credit_colours + x] = M[N.credit_colour_table + x];
    for (;;) {
      if (fire()) return false;
      P.move_credit_colours();
      yield* P.wait_x(0x42);
      if (P.dec(N.number_low) === 0 && P.dec(N.number_high) === 0xFF) return true;
    }
  };
  // the two humps of colour, each a step round
  P.move_credit_colours = () => {
    for (const [first, last] of [[N.credit_colours_2, N.credit_colours_7], [N.credit_colours_11, N.credit_colours_17]]) {
      const c = M[last];
      for (let a = first + 6; a > first; a--) M[a] = M[a - 1];
      M[first] = c;
    }
  };
  P.title_row_pointers = x => {
    M[N.cell_address] = M[N.fill_or_argument] = M[N.row_address_low + x];
    M[N.cell_address_high] = M[N.row_address_high + x]; M[N.pointer_high] = M[N.row_address_high + x] + 0x94;
  };

  // --- the high scores over the landscape: true when the time ran out
  P.show_scores = function* () {
    M[N.background_colour] = 11; M[N.landscape_colour_1] = 12; M[N.landscape_colour_2] = 15;
    M[N.take_off_on] = 0; vic(0x20, 0);
    yield* P.start_overlay_interrupts(0);
    vic(0x15, 0x3F);
    P.clear_text_sprites(); P.draw_text_block(N.high_scores); P.clear_sprite_positions();
    vic(0x1D, 0x3F); vic(0x17, 0x3F); vic(0x10, 0x20);
    P.place_text_sprites();
    M[N.score_colour_timer] = 1; M[N.score_colour_number] = 0;
    return yield* wait_for_fire(0x1B58, () => { P.cycle_score_colours(); P.stage_select(); });
  };
  P.cycle_score_colours = () => {
    if (P.dec(N.score_colour_timer)) return;
    M[N.score_colour_timer] = 0x80;
    const y = M[N.score_colour_number];
    for (let x = 5; x >= 0; x--) vic(0x27 + x, M[N.score_colours + y]);
    M[N.score_colour_number] = (y + 1) % 5;
  };
  // the hidden stage select: the left-arrow key held down steps the first stage
  P.stage_select = () => {
    if (!M[N.stage_select_unlocked]) return;
    P.io.ciaWrite(0, 0x7F);
    if (P.io.ciaRead(1) !== 0xFD || P.dec(N.select_timer)) return;
    M[N.select_timer] = M[N.select_pace];
    if (P.dec(N.start_stage_operand_source) === 0) M[N.start_stage_operand_source] = 0x18;
    M[N.background_colour] = M[N.start_stage_operand_source];
    P.restore_patched_code();
  };

  // --- around a stage
  P.show_get_ready = function* () {
    w(N.scroll_fine, 7);
    M[N.take_off_on] = 1;
    yield* P.start_overlay_interrupts(1);
    P.clear_sprite_positions();
    vic(15, 0x82); vic(14, 0xA7);
    w(N.sfx_request, 1);
    vic(0x20, 0); vic(0x17, 0);
    M[N.background_colour] = 6;
    P.clear_text_sprites();
    wide(); text_colours(2, 7, 1);
    P.to_decimal(M[N.stages_left]);
    M[N.get_ready_stage_units] = M[N.decimal_digits]; M[N.get_ready_stage] = M[N.decimal_tens];
    P.copy_area_name();
    P.draw_text_block(N.get_ready_text);
  };
  P.copy_area_name = () => {
    const area = M[N.stages_left] - 1 >> 2;
    M[N.fill_or_argument] = area;
    M.copyWithin(N.get_ready_text, N.area_names + 18 * area, N.area_names + 18 * area + 18);
  };
  P.show_stage_bonus = function* () {
    yield* P.start_overlay_interrupts(1);
    vic(0x20, 0); vic(0x17, 0);
    M[N.take_off_on] = 0; M[N.background_colour] = 6;
    vic(12, 0); vic(13, 0);
    P.show(0x47FF, 0x6C);
    wide(); text_colours(1, 1, 7);
    M[N.bonus_rolls] = r(N.rolls_left) + 0x31;
    P.add_score(r(N.rolls_left) + 1 & 255, 3);
    P.to_decimal(P.percentage(M[N.kills_total], M[N.enemies_total]));
    for (const [d, a, b] of [[N.decimal_hundreds, N.bonus_percentage, N.bonus_points], [N.decimal_tens, N.bonus_percentage_tens, N.bonus_points_tens], [N.decimal_digits, N.bonus_percentage_units, N.bonus_points_units]]) M[a] = M[b] = M[d];
    for (let x = 2; x >= 0; x--) { M[N.work_low] = x; M[N.work_high] = 4 - x; P.add_score(M[N.decimal_digits + x] - 0x30, 4 - x); }
    P.draw_text_block(N.bonus_text);
    yield* wait_for_fire(0x2CEC, null);
    P.end_overlay();
  };
  P.show_life_lost = function* () {
    M[N.take_off_on] = 0;
    yield* P.start_overlay_interrupts(1);
    vic(0x20, 0); vic(0x17, 0);
    P.clear_text_sprites();
    vic(0x1D, 0x3F); vic(0x10, 0x20);
    for (let x = 13; x >= 0; x--) vic(x, 0);
    P.place_text_sprites();
    text_colours(1, 1, 2);
    M[N.life_lost_lives] = M[N.fill_or_argument] + 0x31;
    P.to_decimal(M[N.stages_left]);
    M[N.life_lost_stage_units] = M[N.decimal_digits]; M[N.life_lost_stage] = M[N.decimal_tens];
    P.show(0x47FF, 0x63);
    P.draw_text_block(N.life_lost_text);
  };

  // --- the high-score table: six lines of 18, the score in the fifth to eleventh
  P.enter_high_score = function* () {
    for (let i = 0; i < 6; i++) if (P.beats_entry(N.high_scores + 18 * i)) { yield* P.insert_score(); return; }
  };
  P.beats_entry = at => {
    P.setWord(N.work_low, at);
    for (let y = 4; y < 256; y++) { const a = r(SCORE - 4 + y), b = M[at + y]; if (a !== b) return a > b; }
    return true;
  };
  P.make_room = () => {
    const at = P.word(N.work_low), last = N.high_scores + 90;
    if (at === last) return;
    let to = last;
    for (; ; to -= 18) { for (let y = 17; y > 4; y--) M[to + y] = M[to - 18 + y]; if (to === at) break; }
    P.setWord(N.scratch_a, to); P.setWord(N.number_low, to - 18);
  };
  P.insert_score = function* () {
    P.make_room();
    const at = P.word(N.work_low), line = N.name_entry_line;
    for (let y = 3; y >= 0; y--) M[line + y] = M[at + y];
    for (let y = 17; y > 10; y--) M[at + y] = M[line + y] = 0x20;
    for (let x = 6; x >= 0; x--) M[line + 4 + x] = M[at + 4 + x] = r(SCORE + x);
    P.to_decimal(0x19 - M[N.fill_or_argument]);
    M[N.name_entry_stage] = M[at + 16] = M[N.decimal_tens]; M[N.name_entry_stage_units] = M[at + 17] = M[N.decimal_digits];
    P.setWord(N.name_line, at);
    M[N.take_off_on] = 0;
    yield* P.start_overlay_interrupts(1);
    P.clear_text_sprites(); P.draw_text_block(N.letter_grid); P.clear_sprite_positions();
    vic(0x1D, 0x3F); vic(0x17, 0x3F); vic(0x10, 0x20); vic(0x15, 0x7F); vic(0x1C, 0x40); vic(0x25, 2); vic(0x26, 10);
    P.place_text_sprites();
    text_colours(1, 1, 7);
    M[N.cursor_column] = 8; M[N.cursor_row] = 3;
    P.place_cursor();
    w(N.sprite_6_picture, 0xD6);
    vic(0x2D, 0);
    M[N.letter_number] = 0; w(N.entering_name, 1);
    w(N.letters_changed, 0xD6);                      // the cursor's picture, still in hand: drawn once more
    M[N.background_colour] = 11; M[N.landscape_colour_1] = 12; M[N.landscape_colour_2] = 15;
    // the interrupt reads the stick and changes the name; here it is drawn again each time
    for (let see = r; ;) {
      w(N.overlay_time_hi, 0xFF);
      if (see(N.letters_changed)) {
        yield { cp: 0x8B6E };
        P.draw_text_block(N.letter_grid); w(N.letters_changed, 0);
        see = r;
      }
      if (!see(N.entering_name)) break;
      yield;
      see = a => M[a];
    }
    yield { cp: 0x8B81 };
    yield* P.wait_x(0x50);
    const is = name => [2, 1, 0].every(x => r(N.name_entry_initials + x) === M[name + x]);
    if (is(N.pause_initials)) M[N.pause_unlocked] = 1; else if (is(N.stage_select_initials)) M[N.stage_select_unlocked] = 1;
  };

  // --- the name entry's cursor, sprite 6, moved by the interrupt over nine columns and four rows
  P.cursor_position = () => {
    const c = M[N.cursor_column], x = (c << 5 & 255) + 0x23 + (c << 5 >> 8);
    M[N.work_low] = x; M[N.work_high] = c >= 7 ? 1 : 0;
    return 26 * M[N.cursor_row] + 0x5E;
  };
  P.place_cursor = () => {
    const y = P.cursor_position();
    vic(12, M[N.work_low]);
    if (M[N.work_high]) vic(0x10, P.io.vicRead(0x10) | 0x40);
    vic(13, y);
  };
  P.glide_cursor = () => {
    const x = P.io.vicRead(12), high = P.io.vicRead(0x10) & 0x40 ? 1 : 0;
    M[N.cursor_x_low] = x; M[N.cursor_x_high] = high;
    const y = P.cursor_position(), left = P.word(N.work_low) - (x | high << 8);
    M[N.glide_distance] = left;
    // each step reads the register it changes, and after a step left looks at it again
    if (left > 0) { vic(12, P.io.vicRead(12) + 1); if (x === 255) vic(0x10, P.io.vicRead(0x10) | 0x40); }
    if (left < 0) { vic(12, P.io.vicRead(12) - 1); if (P.io.vicRead(12) === 255) vic(0x10, P.io.vicRead(0x10) & 0xBF); }
    const v = P.io.vicRead(13);
    if (v < y) vic(13, P.io.vicRead(13) + 1); else if (v > y) vic(13, P.io.vicRead(13) - 1);
  };
  P.enter_name_frame = () => {
    P.glide_cursor(); P.glide_cursor();
    const y = P.cursor_position();
    if (M[N.work_low] !== P.io.vicRead(12) || y !== P.io.vicRead(13) || r(N.sfx_playing)) return;
    const stick = P.io.ciaRead(0);
    if (!(stick & 1) && M[N.cursor_row]) M[N.cursor_row]--;
    if (!(stick & 2) && M[N.cursor_row] !== 3) M[N.cursor_row]++;
    if (!(stick & 4) && M[N.cursor_column]) M[N.cursor_column]--;
    if (!(stick & 8) && M[N.cursor_column] !== 8) M[N.cursor_column]++;
    if (!(stick & 0x10)) P.pick_letter();
  };
  // the dollar sign ends the entry, the quotation mark rubs out
  P.pick_letter = () => {
    const row = 18 * M[N.cursor_row];
    M[N.row_times_18] = row;
    P.setWord(N.work_low, N.letter_grid);
    const c = M[N.letter_grid + row + 2 * M[N.cursor_column]], n = M[N.letter_number];
    if (c === 0x24) { P.dec(N.entering_name); return; }
    if (c === 0x22) { P.store_letter(0x20, n); M[N.letter_number] = n ? n - 1 : 0; P.inc(N.letters_changed); w(N.sfx_request, 7); return; }
    w(N.sfx_request, 12);
    const x = n === 3 ? 3 : n + 1;
    M[N.letter_number] = x;
    P.store_letter(c, x);
    P.inc(N.letters_changed);
  };
  P.store_letter = (a, x) => { M[N.name_entry_gap + x] = a; P.setWord(N.work_low, P.word(N.name_line)); M[P.word(N.name_line) + x + 11] = a; };
};
})(typeof window !== 'undefined' ? window : globalThis);
