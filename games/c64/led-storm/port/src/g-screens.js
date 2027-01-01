// Everything that is not the road ($3604-$3DC5, $4989-$5259, $8ED0): the waits, the text, the title
// with its pages, its table and its name entry, the map, and the dissolves between pictures.
(function (root) {
'use strict';
const N = root.LedStormNames;
root.LedStormGroups.screens = function (P) {
  const M = P.M, w = P.w, vic = P.vic;
  const PT = N.pointer_or_temporary, PH = N.pointer_high, P4 = N.second_pointer, P4H = N.second_pointer_high, P6 = N.third_pointer, P6H = N.third_pointer_high;
  const SPACE = 0x2F;
  const fire = () => !(P.io.ciaRead(0) & 0x10);

  P.random_byte = () => {
    const low = M[N.random_low] << 1, high = M[N.random_high] << 1 | low >> 8;
    M[N.random_low] = low; M[N.random_high] = high;
    const a = ((M[N.random_high] ^ M[N.random_low]) + M[N.random_high] + (high >> 8) ^ P.io.ciaRead(4)) & 255;
    M[N.random_low] = a;
    return a;
  };

  // --- waits
  P.wait_frame = function* () {
    yield { cp: 0x4999 };
    const f = P.M[N.frame_count];
    while (P.M[N.frame_count] === f) yield;
    yield { cp: 0x499F };
  };
  P.wait_frames = function* (n) { M[N.wait_count] = n; do yield* P.wait_frame(); while (--M[N.wait_count] !== 0); };
  P.wait_fire_press_release = function* () {
    do yield* P.wait_frame(); while (!fire());
    do yield* P.wait_frame(); while (fire());
  };
  P.wait_fire_or_frames = function* (n) {
    do yield* P.wait_frame(); while (!fire() && --n !== 0);
    do yield* P.wait_frame(); while (fire());
  };

  // --- the picture's memory
  P.clear_picture = () => {
    vic(0x20, 0); vic(0x21, 0); vic(0x15, 0);
    P.fill_colour_memory(0);
    for (let a = 0xC400; a < 0xC800; a++) w(a, SPACE);
  };
  P.release_keyboard = () => { P.io.ciaWrite(2, 0xFF); P.io.ciaWrite(0, 0x7F); P.io.ciaWrite(1, 0xFF); };
  P.fill_colour_memory = a => { for (let i = 0; i < 0x400; i++) P.colour(i, a); };
  P.add_to_pointer_02 = by => P.setWord(PT, P.word(PT) + by);
  P.fill_characters = a => { M.fill(a, 0xC800, 0xD000); M[N.fill_characters_operand] = 0xD0; };

  // --- text: characters, $80-$87 commands, and $F0-$FF a colour. x and y are what the game has in the
  // registers, which print_text keeps in two bytes
  P.print_text = (at, x, y) => { M[N.text_saved_x] = x; M[N.text_saved_y] = y; P.print_text_at(at); };
  P.print_text_at = at => { P.setWord(N.text_screen_pointer, at); while (P.print_next()); };
  // the next byte of the text: false at its end
  P.print_next = () => {
    const at = P.word(N.text_screen_pointer), a = M[at];
    let y = 1;
    if (!(a & 0x80)) P.print_character(a);
    else if (a >= 0xF0) M[N.text_colour_operand] = a & 15;
    else {
      const x = a << 1 & 255;
      M[N.text_command_operand] = M[N.text_commands + x]; M[N.text_command_operand_high] = M[N.text_commands_high + x];
      y = P.TEXT_COMMANDS[x >> 1](at);
      if (y === 0) return false;
    }
    P.setWord(N.text_screen_pointer, at + y);
    return true;
  };
  P.print_character = a => {
    const at = P.word(N.text_character_low), colour = P.word(N.text_colour_low);
    if (M[N.print_character] === 0x4C) P.print_tall_character(a, at, colour);
    else { M[at] = a | M[N.letter_offset]; P.colour(colour, M[N.text_colour_operand]); }
    M[N.text_character_low]++; M[N.text_colour_low]++;
    if (M[N.text_colour_low] === 0) { M[N.text_character_operand]++; M[N.text_colour_address]++; }
  };
  P.print_tall_character = (a, at, colour) => {
    a = (a << 1) + 0x40;
    P.setWord(PT, at); P.setWord(P4, colour);
    M[at] = a; M[at + 0x28] = a | 1;
    P.colour(colour + 0x28, M[N.text_colour_operand]); P.colour(colour, M[N.text_colour_operand]);
  };
  // each command returns how many bytes it is long, 0 for the end
  P.end_text = () => 0;
  P.text_position = at => {
    const column = M[at + 1], row = M[at + 2], to = (M[N.screen_row_offsets + 2 * row] | M[N.screen_row_offsets_high + 2 * row] << 8) + column + 0xC400;
    M[N.text_column_operand] = column;
    P.setWord(N.text_character_low, to);
    M[N.text_colour_low] = to; M[N.text_colour_address] = to >> 8 & 3 | 0xD8;
    return 3;
  };
  P.text_clear_screen = () => { P.clear_picture(); return 1; };
  P.text_border_colour = at => { vic(0x20, M[at + 1]); return 2; };
  P.text_background_colour = at => { vic(0x21, M[at + 1]); return 2; };
  P.text_letter_offset = at => { M[N.letter_offset] = M[at + 1]; return 2; };
  P.text_tall_on = () => { M[N.print_character] = 0x4C; return 1; };
  P.text_tall_off = () => { M[N.print_character] = 0x2C; return 1; };
  P.TEXT_COMMANDS = ['text_position', 'end_text', 'text_clear_screen', 'text_border_colour', 'text_background_colour', 'text_letter_offset',
    'text_tall_on', 'text_tall_off'].map(name => at => P[name](at));

  // --- MAX's text, a letter every three frames, until the fire button
  P.print_text_slowly = function* (at) {
    M[N.slow_text_switch] = 0x20;
    P.setWord(N.text_screen_pointer, at);
    for (;;) {
      const a = M[P.word(N.text_screen_pointer)];
      if (!(a & 0x80) && M[N.print_character] !== 0x4C && !(yield* P.speak_letter(a))) break;
      if (!P.print_next()) break;
    }
    P.stop_slow_text();
  };
  P.stop_slow_text = () => { M[N.slow_text_switch] = 0x2C; P.loudspeaker_off(); };
  P.loudspeaker_off = () => { for (let x = 11; x >= 0; x--) { P.colour(0x348 + x, 0); P.colour(0x370 + x, 0); } };
  // false when the button is pressed, which leaves the whole text
  P.speak_letter = function* (a) {
    yield* P.wait_frames(3);
    P.loudspeaker_off();
    let x = a >> 2 & 15;
    if (x >= 12) x -= 12;
    for (; x >= 0; x--) { const c = M[N.loudspeaker_colours + x]; P.colour(0x348 + x, c); P.colour(0x370 + x, c); }
    return !fire();
  };

  // --- the dissolves: one pixel of each character's 64 at a time, in the order of two tables
  P.dissolve_in = function* () { for (let x = 0x3F; x >= 0; x--) { M[PT] = M[N.pixel_clear_masks + M[N.dissolve_columns + x]]; yield* P.dissolve_in_step(x); } };
  // from dissolve_wait, whose first byte says whether to wait
  P.dissolve_in_step = function* (x) {
    if (M[N.dissolve_wait] === 0x20) yield* P.wait_frame(); else yield { cycles: 0 };
    P.uncover_letters(x);
  };
  P.uncover_letters = x => {
    const mask = M[PT];
    for (let y = M[N.dissolve_rows + x]; y < 256; y += 8) {
      M[0xC800 + y] = M[0xC800 + y] & mask | M[0xC000 + y] ^ 0xFF;
      M[PH] = M[0xC100 + y] ^ 0xFF;
      M[0xC900 + y] = M[0xC900 + y] & mask | M[PH];
      for (const page of [0, 0x100, 0x200]) M[0xCA00 + page + y] = M[0xCA00 + page + y] & mask | M[N.tall_letters_128 + page + y];
    }
  };
  // what the last step of a dissolve leaves in Y
  const lastRow = () => 7 - M[N.dissolve_rows];
  P.dissolve_out = function* () { for (let x = 0x3F; x >= 0; x--) { P.cover_letters(x); yield { cycles: 0 }; } };
  P.cover_letters = x => {
    const mask = M[N.pixel_set_masks + M[N.dissolve_columns + x]], y = 7 - M[N.dissolve_rows + x];
    for (let i = 0; i < 0x8E; i++) M[0xC800 + 8 * i + y] |= mask;
    P.setWord(P4, 0xC800 + 8 * 0x8E); M[N.road_row_low] = 0;
  };
  // false when the fire button leaves the first map
  P.dissolve_picture_in = function* (y) {
    for (let x = 0; x < 0x10; x++) M[N.ground_samples + x] = M[N.picture_page_lists + y + x];
    for (let x = 0x3F; x >= 0; x--) {
      const mask = M[PT] = M[N.pixel_set_masks + 7 - M[N.dissolve_columns + x]];
      yield* P.wait_frame();
      if (M[N.cache_first_row] === 0 && fire()) return false;
      P.uncover_picture(x, mask);
    }
    return true;
  };
  P.uncover_picture = (x, mask) => {
    for (let page = 0; page < 8; page++) {
      const from = P.word(N.ground_samples + 2 * page), to = 0xC800 + 0x100 * page;
      for (let i = M[N.dissolve_rows + x]; i < 256; i += 8) M[to + i] |= M[from + i] & mask;
    }
  };
  P.dissolve_picture_out = function* () {
    M[P4] = 0;
    for (let x = 0x3F; x >= 0; x--) { P.cover_picture(x); yield { cycles: 0 }; }
  };
  P.cover_picture = x => {
    const mask = M[PT] = M[N.pixel_clear_masks + 7 - M[N.dissolve_columns + x]];
    M[PH] = 7 - M[N.dissolve_rows + x];
    for (let a = 0xC800 + M[PH]; a < 0xD000; a += 8) M[a] &= mask;
    M[P4H] = 0xD0;
  };

  // --- the title. Returns what it leaves in Y
  P.show_title = function* () {
    P.clear_picture();
    // meant as a store into dissolve_wait, this is a call there: one step of the dissolve
    yield* P.dissolve_in_step(0);
    w(N.picture_mode, 0);
    vic(0x17, 0); vic(0x1D, 0);
    w(N.bars_off, 0xFF); w(N.hold_play_irq, 0xFF);
    P.prepare_logo();
    M[N.stage_number]++;
    const [x, y] = yield* P.enter_high_score();
    w(N.bottom_bar_line, 0x8B);
    w(N.star_colour_step, 8); w(N.star_colour_step_2, 8); w(N.flash_step, 8);
    P.print_text(N.press_fire_text, x, y);
    return yield* P.show_title_logo(y);
  };
  P.show_title_logo = function* (y) {
    vic(0x22, 0); vic(0x23, 0);
    for (let x = 0xA0; x > 0; x--) {
      M[0xC3FF + x] = M[N.logo_map_base + x] | 0xE0; M[0xC49F + x] = M[N.logo_map_row_5 + x] | 0xE0;
      P.colour(x - 1, 9); P.colour(0x9F + x, 9);
    }
    M[N.fuel_can_lights] = 0;
    M[N.work_1] = M[N.title_first_page_number];
    yield* P.show_title_page(y);
    yield* P.title_loop();
    yield* P.wait_fire_press_release();
    yield* P.dissolve_out();
    w(N.bars_off, 0xFF);
    yield* P.wait_frame();
    vic(0x21, 0);
    M[N.title_first_page_number] = 1;
    P.clear_picture();
    return lastRow();
  };
  P.title_loop = function* () {
    for (;;) {
      yield* P.adjust_filter();
      P.show_version();
      if (fire()) return;
      if (--M[N.work_2] !== 0) continue;
      M[N.work_1] = M[N.work_1] + 1 & 3;
      yield* P.next_title_page();
    }
  };
  P.next_title_page = function* () { yield* P.dissolve_out(); yield* P.show_title_page(lastRow()); };
  P.show_title_page = function* (y) {
    if (P.r(N.fuel_left) === 0) yield* P.start_tune(0);
    for (let a = 0xC540; a < 0xC772; a++) M[a] = SPACE;
    const page = M[N.work_1];
    yield* P.set_colour_bars(page, 0);
    M[N.work_2] = M[N.title_page_time + page];
    M[N.title_page_operand] = M[N.title_page_low + page]; M[N.title_page_operand_high] = M[N.title_page_high + page];
    P[['print_conversion_credits', 'print_best_scores_page', 'print_makers', 'print_best_scores_page'][page]](page, y);
    yield* P.dissolve_in();
  };
  P.print_conversion_credits = (x, y) => P.print_text(N.conversion_credits_text, x, y);
  P.print_makers = (x, y) => P.print_text(N.makers_text, x, y);
  P.print_best_scores_page = (x, y) => { P.print_text(N.todays_best_text, x, y); P.print_score_table(); };
  // the list of colour bars changes between two frames
  P.set_colour_bars = function* (list, text) {
    w(N.title_bars_or_text, text);
    w(N.bar_list_address, M[N.title_bar_lists + 2 * list]); w(N.bar_list_address_high, M[N.title_bar_lists_high + 2 * list]);
    w(N.bars_off, 0);
    yield* P.wait_frame();
  };
  P.prepare_logo = () => {
    P.fill_characters(0xFF);
    for (let x = 0; x < 256; x++) M[0xCF00 + x] = M[N.logo_characters + x];
    for (let i = 0; i < 0x200; i++) { M[N.tall_letters_128 + 2 * i] = M[0xC000 + i] ^ 0xFF; M[N.tall_letters_128 + 2 * i + 1] = 0xFF; }
    P.setWord(PT, 0xC200); P.setWord(P4, N.tall_letters_128 + 0x400);
  };

  // --- the table of scores
  P.print_score_table = () => P.row_a_position(0x0B);
  P.row_a_position = row => {
    P.setWord(PT, (M[N.screen_row_offsets + 2 * row] | M[N.screen_row_offsets_high + 2 * row] << 8) + 0xC405);
    P.setWord(N.road_fine_column, 0x3B6E);
    M[P4H] = 0;
    do {
      M[P4] = 0;
      const rank = M[P4H] + 1, entry = P.word(N.road_fine_column);
      P.print_table_character(rank === 10 ? 1 : SPACE, 0x0F); P.print_table_character(rank === 10 ? 0 : rank, 0x0F);
      P.print_table_character(0x25, 0x0F); P.print_space(0x0F);
      M[P6] = 0;
      for (let y = 0; y < 4; y++) { P.print_digit(M[entry + y] >> 4, y); P.print_digit(M[entry + y] & 15, y); }
      P.print_space(4);
      for (let y = 5; y < 15; y++) P.print_table_character(M[entry + y], y);
      P.print_space(15);
      M[P6] = 0;
      const stage = M[entry + 4], tens = P.divide_by_ten(stage), hundreds = P.divide_by_ten(tens[0]);
      for (const digit of [hundreds[0], hundreds[1], tens[1]]) P.print_digit(digit, hundreds[0]);
      P.add_to_pointer_02(0x28);
      P.setWord(N.road_fine_column, entry + 0x0F);
      M[P4H]++;
    } while (M[P4H] !== 10);
  };
  P.divide_by_ten = a => [a / 10 | 0, a % 10];
  P.print_digit = (digit, y) => {
    if (digit !== 0) M[P6]--; else if (!(M[P6] & 0x80)) digit = SPACE;
    P.print_table_character(digit, y);
  };
  // it calls the routine that follows it and then runs on into it: two spaces
  P.print_space = y => { P.print_table_character(SPACE, y); P.print_table_character(SPACE, y); };
  P.print_table_character = (a, y) => { M[P6H] = y; M[P.word(PT) + M[P4]] = a; M[P4]++; };

  // a place in the table, when the score has earned one. Returns what it leaves in X and Y
  P.enter_high_score = function* () {
    P.setWord(N.work_1, 0x3BF5);
    w(N.score_place, 10);
    do {
      const entry = P.word(N.work_1);
      let y = 0;
      while (y < 4 && M[N.score_1 + y] === M[entry + y]) y++;
      if (y < 4 && M[N.score_1 + y] < M[entry + y]) { if (M[N.score_place] === 10) return [0, y]; break; }
      P.setWord(N.road_row_low, entry);
      P.setWord(N.work_1, entry - 0x0F);
      w(N.score_place, M[N.score_place] - 1);
    } while (M[N.score_place] !== 0);
    P.make_room_in_table();
    P.store_new_entry();
    yield* P.show_name_entry();
    return [0xFF, lastRow()];
  };
  P.make_room_in_table = () => {
    if (M[N.score_place] === 9) return;
    M[P6H] = 9;
    P.setWord(N.work_1, 0x3BF5); P.setWord(P4, 0x3BE6);
    do {
      const from = P.word(P4), to = P.word(N.work_1);
      for (let y = 14; y >= 0; y--) M[to + y] = M[from + y];
      P.setWord(N.work_1, from); P.setWord(P4, from - 0x0F);
      M[P6H]--;
    } while (M[P6H] !== M[N.score_place]);
  };
  P.store_new_entry = () => {
    const entry = P.word(N.road_row_low);
    for (let y = 3; y >= 0; y--) M[entry + y] = M[N.score_1 + y];
    M[entry + 4] = M[N.stage_number];
    for (let y = 5; y < 15; y++) M[entry + y] = SPACE;
    P.print_text(N.name_entry_text, 0, 0x0F);
  };
  P.show_name_entry = function* () {
    P.row_a_position(6);
    w(N.bottom_bar_line, 0x63);
    yield* P.set_colour_bars(4, 0xFF);
    const x = 2 * M[N.score_place];
    P.setWord(N.saved_actor, (M[N.screen_row_6_offset + x] | M[N.screen_row_6_high + x] << 8) + 0xC414);
    M[N.road_fine_column] = 0xFF;
    vic(0x1C, 0); vic(0, 0); vic(1, 0);
    vic(0x27, 1); vic(0x15, 1); vic(0x1B, 1);
    P.show(0xC7F8, 5);
    yield* P.start_tune(4);
    yield* P.dissolve_in();
    yield* P.name_entry_loop();
    P.store_name();
    vic(0x15, 0); vic(0x1B, 0);
    yield* P.stop_music();
    yield* P.dissolve_out();
  };
  P.name_entry_loop = function* () {
    const at = P.word(N.saved_actor), stick = () => P.io.ciaRead(0);
    for (let x = 0, y = 0; ; ) {
      yield* P.wait_frames(4);
      vic(0x10, x >= 0x1B ? 1 : 0);
      vic(0, M[N.cursor_x + x]); vic(1, x >= 0x0F ? 0xCA : 0xC2);
      const c = M[N.name_characters + x];
      if (y < 10) M[at + y] = c === 0 || c & 0x80 ? SPACE : c;
      if (!(stick() & 4)) { if (--x < 0) x = 0x1E; continue; }
      if (!(stick() & 8)) { if (++x === 0x1F) x = 0; continue; }
      M[N.road_fine_column] = M[N.road_fine_column] >> 1 | (stick() & 0x10 ? 0 : 0x80);
      if ((M[N.road_fine_column] & 0xC0) !== 0x80) continue;      // not pressed just now
      if (c & 0x80) return;
      if (c !== 0) { if (y < 10) y++; } else if (y !== 0) { M[at + y] = SPACE; y--; }
    }
  };
  P.store_name = () => {
    for (let i = 0; i < 10; i++) M[P.word(N.road_row_low) + 5 + i] = M[P.word(N.saved_actor) + i];
    M[N.work_1] = 10; M[N.work_2] = 15;
  };

  // --- two things the title does for whoever knows the keys
  P.adjust_filter = function* () {
    if (M[N.fuel_can_lights] !== 0) {
      const shown = --M[N.fuel_can_lights] !== 0;
      M[0xC770] = shown ? M[N.filter_base] >> 4 : SPACE; M[0xC771] = shown ? M[N.filter_base] & 15 : SPACE;
    }
    yield* P.wait_frames(3);
    P.io.ciaWrite(0, 0xDF);
    const k = P.io.ciaRead(1);
    if (k === 0xF7) { M[N.filter_base]--; M[N.fuel_can_lights] = 0x32; }
    else if (k === 0xFE) { M[N.filter_base]++; M[N.fuel_can_lights] = 0x32; }
    P.set_filter_base();
  };
  P.set_filter_base = () => {
    M[PT] = M[N.filter_base] >> 5;
    w(N.filter_base_low, M[N.filter_base] << 3); w(N.filter_base_high, M[PT]);
    P.release_keyboard();
  };
  // S and E, F and T, K and O together
  P.show_version = () => {
    for (const row of [0xFD, 0xFB, 0xEF]) {
      P.release_keyboard();
      P.io.ciaWrite(0, row);
      if (P.io.ciaRead(1) !== 0x9F) return;
    }
    P.release_keyboard();
    P.print_text(0x8F03, 0xFF, M[N.dissolve_rows] + 0xF8);
  };

  // --- the map: x is which of MAX's texts, $FF when the fuel is gone; y how many dots the route has
  P.show_map = function* (x, y) {
    M[N.cache_first_row] = x; M[N.cache_row] = y;
    P.clear_picture();
    P.fill_characters(0);
    M[N.road_fine_column] = 4;
    w(N.picture_mode, M[N.picture_mode] - 1);
    for (let i = 0; i < 0x200; i++) M[N.tall_letters_128 + i] = M[0xC000 + i] ^ 0xFF;
    P.print_text(N.map_top_edge, 0, 0);
    P.draw_map_sides();
    if (!(M[N.cache_first_row] & 0x80)) yield* P.start_tune(5);
    P.draw_stage_marks();
    if (!(yield* P.dissolve_picture_in(0))) { yield* P.show_stage_name(); return; }
    if (M[N.cache_first_row] !== 0 && M[N.cache_row] !== 0) yield* P.draw_route();
    if (M[N.cache_first_row] & 0x80) yield* P.start_tune(6);
    else if (!(yield* P.let_max_speak())) { yield* P.show_stage_name(); return; }
    // until the fire button, or the end of the tune
    do yield* P.wait_frame(); while (!fire() && P.r(N.fuel_left) !== 0);
    do yield* P.wait_frame(); while (fire());
    yield* P.show_stage_name();
  };
  P.draw_map_sides = () => {
    for (let x = 0x13; x > 0; x--) { M[N.map_side_row_number] = x; P.print_text(N.map_side_row, x, 0); }
    P.print_text(N.map_picture_text, 0, 0);
  };
  P.draw_stage_marks = () => {
    for (let x = 9; x >= 0; x--) {
      const column = M[N.map_mark_columns + x], row = M[N.map_mark_rows + x];
      M[N.map_mark_column] = M[N.map_mark_second_column] = column;
      M[N.map_mark_row] = row; M[N.map_mark_second_row] = row + 1;
      P.print_text(N.map_mark_text, x, row + 1);
    }
  };
  P.draw_route = function* () {
    for (let x = 0; x < 0x24; x++) {
      yield* P.wait_frames(5);
      M[N.route_dot_column] = M[N.route_columns + x]; M[N.route_dot_row] = M[N.route_rows + x];
      P.print_text(N.route_dot_text, x, M[N.dissolve_rows] + 0xF8);
      if (--M[N.cache_row] === 0) return;
    }
  };
  // false when the fire button leaves the first map
  P.let_max_speak = function* () {
    yield* P.wait_fire_or_frames(0x78);
    M[N.work_1] = 0x47;
    do if (!(yield* P.slide_map())) return false; while (--M[N.work_1] !== 0);
    const x = M[N.cache_first_row];
    yield* P.print_text_slowly(M[N.max_text_pointers + x] | M[N.max_text_pointers_high + x] << 8);
    return true;
  };
  P.slide_map = function* () {
    yield* P.wait_frame();
    w(N.road_fine_column, M[N.road_fine_column] - 2 & 7);
    if (M[N.road_fine_column] === 6) {
      yield { wait: 0x3A };
      for (let i = 0; i < 0x400; i++) { M[0xC400 + i] = M[0xC401 + i]; P.colour(i, i < 0x3FF ? P.io.colourRead(i + 1) : P.io.ciaRead(0)); }
      return true;
    }
    P.setWord(PT, 0xC427);
    for (let x = 0x19; x > 0; x--) { M[P.word(PT)] = SPACE; P.add_to_pointer_02(0x28); }
    if (M[N.cache_first_row] === 0 && fire()) return false;
    yield* P.wait_frame();
    return true;
  };
  P.show_stage_name = function* () {
    yield* P.dissolve_picture_out();
    if (!(M[N.cache_first_row] & 0x80)) {
      yield* P.stop_music();
      const x = M[N.stage_number];
      M[N.stage_number_digit] = x + 1;
      P.print_text(N.stage_number_text, x + 1, 0xD0);
      P.print_text_at(M[N.stage_name_low + x] | M[N.stage_name_high + x] << 8);
      M[N.cache_first_row] = 8;
      yield* P.dissolve_picture_in(0);
      yield* P.wait_fire_or_frames(0xFF);          // the game loads 100 into A, and the routine counts X
      yield* P.dissolve_picture_out();
    }
    P.clear_picture();
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
