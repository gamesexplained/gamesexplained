// The title ($A309-$A5FF, $ABC7-$B4DD): the high scores, the credits and the drones' pages, and the
// name a good score lets the player spell.
(function (root) {
'use strict';
const N = root.CitadelNames;
root.CitadelGroups.title = function (P) {
  const M = P.M, io = P.io, st = P.store;
  const FIRE = 0x10, SCREEN = 0x7400;
  const fire = () => !(M[N.joystick] & FIRE);
  const text = (to, from, n) => { for (let y = n - 1; y >= 0; y--) M[to + y] = M[from + y]; };
  const swap = (a, b, n) => { for (let i = 0; i < n; i++) { const v = M[a + i]; M[a + i] = M[b + i]; M[b + i] = v; } };

  P.title_screen = function* () {
    io.ciaWrite(0x0D, 0x7F); io.cia2Write(0x0D, 0x7F); io.ciaRead(0x0D); io.cia2Read(0x0D);
    for (const r of [0x11, 0x15, 0x17, 0x20, 0x21, 0x22, 0x23, 0x25, 0x26]) io.vicWrite(r, 0);
    io.ciaWrite(3, 0); io.ciaWrite(0x0E, 0); io.cia2Write(0x0E, 0);
    M[N.interrupt_index] = M[N.frame_count] = M[N.drones_requested] = M[N.title_page_done] = 0;
    io.vicWrite(0x1C, 0xFF); io.ciaWrite(0, 0xFF); io.ciaWrite(2, 0xFF); M[N.title_page_count] = 0xFF;
    io.cia2Write(2, io.cia2Read(2) | 3); io.cia2Write(0, io.cia2Read(0) & 0xFC | 2);
    io.vicWrite(0x16, 0x18); io.vicWrite(0x18, 0xDE);
    M[0xFFFE] = 0x33; M[0xFFFF] = 0xA5;
    // the title's colours and screen lie in the RAM under the chips, its characters where play keeps
    // its own: those change places
    for (let i = 0; i < 0x400; i++) P.wr(0xD800 + i, M[N.title_colours + i]);
    for (let i = 0; i < 0x400; i++) M[SCREEN + i] = M[N.title_characters_map + i];
    swap(N.title_shapes, 0x7800, 0x800);
    M[N.copy_from] = M[N.copy_to] = 0; M[N.copy_from_high] = 0xE0; M[N.copy_to_high] = 0x80;
    yield* P.at(0xA3F2);
    io.vicWrite(0x11, 0x1B); io.vicWrite(0x12, 0x8F); io.vicWrite(0x1A, 1);
    yield* P.at(0xA401);
    P.cli();
    if (M[N.game_was_played] & 0x80) { yield* P.at(0xA406); yield* P.enter_name(); }
    yield* P.at(0xA409); P.start_music(0);
    // the pages, round and round, until fire
    let page = 'credits';
    for (;;) {
      if (page === 'credits') { yield* P.at(0xA43B); yield* P.show_credits(); page = 'drones'; }
      if (page === 'drones') { yield* P.at(0xA43E); yield* P.show_drones(); page = 'wait'; }
      if (page === 'wait') {
        if (fire()) break;
        if (M[N.drones_requested] & 0x80) { page = 'drones'; continue; }
      }
      page = 'wait';
      if (M[N.frame_count]) { yield* P.turn(); continue; }
      while (!M[N.frame_count]) yield* P.turn();
      yield* P.at(0xA419);
      if (M[N.title_page_count] === 2) { P.clear_title_text(); P.draw_copyright(); st(N.drones_showing, 0); io.vicWrite(0x15, 0); P.draw_high_scores(); }
      st(N.title_page_count, M[N.title_page_count] - 1);
      if (M[N.title_page_count] & 0x80) { st(N.title_page_done, 0); page = 'credits'; }
    }
    yield* P.at(0xA44E);
    st(N.fade_speed, 1);
    yield* P.music_ends(); yield* P.at(0xA458);
    M[N.game_was_played] = 0xFF;
    P.sei();
    M[N.drones_showing] = 0;
    for (const r of [0x11, 0x15, 0x1A, 0x20, 0x21, 0x22, 0x23]) io.vicWrite(r, 0);
    text(SCREEN, N.panel_top_row, 80);
    swap(N.title_shapes, 0x7800, 0x800);
    M[N.copy_from] = M[N.copy_to] = 0; M[N.copy_from_high] = 0xE0; M[N.copy_to_high] = 0x80;
    P.clear_playfield();
    P.draw_empty_panel();
    yield* P.at(0xA532);
  };
  P.draw_empty_panel = () => {
    const both = (a, v) => { M[a] = M[a + 0x400] = v; }, C = 0xD800;
    for (let i = 0; i < 0x400; i++) P.wr(C + i, 8);
    for (let y = 7; y >= 0; y--) { P.wr(C + 0x43 + y, 7); both(N.panel_energy + y, 0x20); P.wr(C + 0x2A + y, 1); }
    for (const [c, at] of [[1, [0x32, 0x34, 0x4D]], [4, [0x29, 0x30, 0x35, 0x42, 0x4B, 0x4E]], [7, [0x31, 0x33, 0x4C]]]) for (const a of at) P.wr(C + a, c);
    both(N.panel_monitors, 4); both(N.panel_weapon, 0); both(N.panel_robot, 0x20);
    for (let x = 5; x >= 0; x--) both(N.panel_score + x, 0);
  };
  P.music_ends = function* () { while (M[N.music_playing] & 0x80) yield* P.turn(); };

  // the title's keys, once a frame in its interrupt: read a row at a time, and the first one held wins
  P.read_title_keys = () => {
    const held = bit => !(io.ciaRead(1) & bit);
    io.ciaWrite(0, 0xFE);
    if (held(2)) { M[N.return_pressed] = 0xFF; return P.read_title_stick(); }
    M[N.return_pressed] = 0;
    for (const [bit, on, words] of [[0x10, 0, N.text_normal], [0x20, 0xFF, N.text_random]]) if (held(bit)) {
      M[N.random_traps] = on; text(0x77C8, words, 7); text(0x77CF, N.text_traps_selected, 17);
      return P.read_title_stick();
    }
    if (held(0x40)) {
      if (!(M[N.f5_held] & 0x80)) M[N.drones_requested] = M[N.f5_held] = 0xFF;
      M[N.joystick] = 0x1F;
      return;
    }
    if (held(8)) { io.ciaWrite(0, 0xFF); M[N.joystick] = 0x0F; return; }     // F7 is fire
    io.ciaWrite(0, 0x7F);
    if (!held(0x10)) return P.read_title_stick();
    if (!(M[N.space_held] & 0x80)) {
      M[N.frame_count] = M[N.space_held] = M[N.drone_page_delay] = M[N.title_page_count] = 0xFF; io.ciaWrite(0, 0xFF);
    }
    M[N.joystick] = 0x1F;
  };
  P.read_title_stick = () => {
    io.ciaWrite(0, 0xFF); M[N.space_held] = M[N.f5_held] = 0;
    io.ciaWrite(2, 0); M[N.joystick] = io.ciaRead(0) & 0x1F; io.ciaWrite(2, 0xFF);
  };

  P.clear_title_text = () => {
    for (let y = 0; y < 256; y++) {
      M[0x7590 + y] = M[0x7600 + y] = M[0x76C8 + y] = 0x80;
      P.wr(0xD990 + y, 0x80); P.wr(0xDA00 + y, 0x80); P.wr(0xDB00 + y, 0x80);
    }
  };
  P.draw_copyright = () => text(0x77C8, N.text_copyright, 24);
  // the table: four rows of 80 characters
  P.draw_high_scores = () => {
    text(0x75EB, N.text_high_score_table, 18);
    const PLACES = [[0x93, 0x94], [0x8E, 0x84], [0x92, 0x84], [0x94, 0x88]];
    for (let i = 0; i < 4; i++) {
      const row = 0x765E + 80 * i;
      text(row + 0x16, N.text_city, 4);
      M[row] = 0xA1 + i; M[row + 1] = PLACES[i][0]; M[row + 2] = PLACES[i][1];
      for (let k = 0; k < 6; k++) { const b = M[N.high_scores + 4 * i + 2 - (k >> 1)]; M[row + 4 + k] = 0xA0 | (k & 1 ? b & 15 : b >> 4); }
      text(row + 12, N.high_score_names + 8 * i, 8);
      M[row + 0x1B] = M[N.high_score_cities + i];
    }
    M[N.text_pointer] = 0x5A; M[N.score_low] = 0x77;   // the pointer's high byte is the score's first
  };

  // --- the credits, a line or two at each wrap of the frame count, over some twenty seconds
  P.show_credits = function* () {
    st(N.frame_count, 0); M[N.credits_line] = 0;
    P.draw_copyright(); P.draw_high_scores();
    while (!M[N.frame_count]) yield* P.turn();
    for (;;) {
      const n = M[N.credits_line], f = M[N.frame_count];
      if (!f) {
        yield* P.at(0xB3DC);
        const next = ++M[N.credits_line];
        if (next >= 4) return;
        if (next === 1) { P.clear_title_text(); P.draw_copyright(); }
        text([0x75E5, 0x765D, 0x76FD][next - 1], [N.text_thanks, N.text_robin_levy, N.text_john_kemp][next - 1], 30);
        while (!M[N.frame_count]) yield* P.turn();
        continue;
      }
      if (fire()) return;
      if (f === 0x7E) {
        if (n === 2) text(0x76AD, N.text_dan_phillips, 30);
        if (n === 3) text(0x774D, N.text_software_studios, 30);
      }
      if (M[N.drones_requested] & 0x80) return yield* P.show_drones();
      yield* P.turn();
    }
  };

  // --- the drones: six of a kind, its name, and all 21 kinds in turn, two wraps of the count each
  P.show_drones = function* () {
    do {
      yield* P.at(0xAD12);
      P.clear_title_text(); P.draw_copyright(); P.set_six_pointers(0x25);
      for (let x = 11; x >= 0; x--) io.vicWrite(x, M[N.title_sprite_positions + x]);
      io.vicWrite(0x10, 0x20); io.vicWrite(0x25, 0); st(N.drone_animation_step, 1); io.vicWrite(0x26, 1); io.vicWrite(0x15, 0x3F);
      st(N.drone_page_delay, 0); st(N.drone_type, 0); st(N.drones_requested, 0);
      st(N.drone_index, 0xFF); st(N.drones_showing, 0xFF); st(N.frame_count, 0xFF);
      for (;;) {
        if (fire()) return;
        if (M[N.drones_requested] & 0x80) break;
        if (M[N.title_page_done] & 0x80 && !M[N.frame_count]) return;
        yield* P.turn();
      }
    } while (true);
  };
  P.set_six_pointers = p => { for (let x = 5; x >= 0; x--) st(0x77F8 + x, p); };
  // in the title's interrupt
  P.run_drones_page = () => {
    if (!(M[N.drones_showing] & 0x80)) return;
    if (!M[N.frame_count]) {
      if (--M[N.drone_page_delay] & 0x80) { P.next_drone(); return; }
    } else if (M[N.frame_count] & 1) return;
    P.animate_drone();
  };
  P.next_drone = () => {
    M[N.drone_page_delay] = 1;
    const y = ++M[N.drone_index] & 255;
    if (y >= 0x15) { M[N.title_page_done] = 0xFF; M[N.title_page_count] = 2; return; }
    M[N.title_bar_background] = M[N.drone_backgrounds + y]; M[N.title_bar_colour_1] = M[N.drone_colours_1 + y]; M[N.title_bar_colour_2] = M[N.drone_colours_2 + y];
    const type = M[N.drone_type] = M[N.drone_types + y];
    if (type) {
      M[N.drone_animation_delay] = M[N.type_animation_rate + type] & 0x7F;
      P.set_six_pointers(M[N.type_first_picture + type]);
      M[N.drone_animation_step] = 1;
      for (let i = 0; i < 6; i++) io.vicWrite(0x27 + 5 - i, M[N.object_colours + ((type & 15) - i & 15)]);
    }
    P.draw_surrounds(); P.draw_drone_text();
  };
  // as animate_object does it, on the title's own sprites
  P.animate_drone = () => {
    const type = M[N.drone_type];
    if (!type) { if (M[N.drone_index] === 0x0E) P.pulse_title_shafts(); P.set_six_pointers(0x25); return; }
    if (!(--M[N.drone_animation_delay] & 0x80)) return;
    const p = M[0x77F8], loop = M[N.type_loop_picture + type], rate = M[N.type_animation_rate + type];
    M[N.drone_animation_delay] = p < loop ? 1 : rate & 0x7F;
    if (p === loop) { M[N.drone_animation_step] = 1; P.set_six_pointers(p + 1); }
    else if (p !== M[N.type_last_picture + type]) P.set_six_pointers(p + M[N.drone_animation_step] & 255);
    else if (rate & 0x80) { M[N.drone_animation_step] = 0xFF; P.set_six_pointers(p - 1); }
    else if (type < 4) { M[N.drone_type] = 0; M[N.drone_animation_step] = 1; P.set_six_pointers(0x25); return; }
    else P.set_six_pointers(loop);
    if (type < 4) io.vicWrite(0x27, M[N.explosion_colours + (M[0x77F8] - 0x59 & 255)]);
  };
  P.pulse_title_shafts = () => {
    if (!(--M[N.title_pulse_delay] & 0x80)) return;
    M[N.title_pulse_delay] = 3; M[N.title_pulse] ^= 0xFF;
    const from = M[N.title_pulse] & 0x80 ? N.title_pulse_b : N.title_pulse_a;
    for (let y = 2; y >= 0; y--) for (let i = 0; i < 6; i++) M[0x7684 + 6 * i + y] = M[from + y];
  };
  P.draw_surrounds = () => {
    const from = [0, N.surround_pod, N.surround_lift, N.surround_exit][M[N.drone_surrounds + M[N.drone_index]]];
    for (let x = 0x13; x >= 0; x--) for (let i = 0, y = M[N.surround_cells + x]; i < 6; i++) {
      M[0x7683 + 6 * i + y] = from ? M[from + x] : 0x80; P.wr(0xDA83 + 6 * i + y, 8);
    }
  };
  P.draw_drone_text = () => {
    const from = N.drone_texts + 24 * M[N.drone_index];
    M[N.copy_from] = from; M[N.copy_from_high] = from >> 8;
    text(0x7610, from, 24);
  };

  // --- after a game: a place in the table, and a name for it
  P.enter_name = function* () {
    st(N.title_page_done, 0xFF); P.start_music(1); P.find_place();
    let at = 0;
    if (M[N.earned_place] & 0x80) {
      yield* P.at(0xB1AE);
      for (let y = 7; y >= 0; y--) M[N.typed_name + y] = 0x9B;
      P.store_high_score(); P.draw_high_scores();
      const row = M[N.table_place] >> 2;
      at = M[N.name_rows_low + row] | M[N.name_rows_high + row] << 8;
      M[N.text_pointer] = M[N.copy_from] = at; M[N.score_low] = at >> 8; M[N.copy_from_high] = (at >> 8) + 0x64;
    }
    do yield* P.at(0xB1D4); while (fire());
    if (!(M[N.earned_place] & 0x80)) {
      P.draw_high_scores(); P.draw_copyright();
      while (M[N.music_playing] && !fire()) yield* P.turn();
    } else {
      text(0x77C8, N.text_press_return, 24);
      const spelled = yield* P.spell_name(at);
      if (!spelled) return yield* P.leave_name();
    }
    yield* P.at(0xB2A6);
    st(N.fade_speed, 2);
    yield* P.music_ends();
    yield* P.leave_name();
  };
  P.leave_name = function* () {
    yield* P.at(0xB2B0);
    while (fire()) yield* P.turn();
    yield* P.at(0xB2B6);
    st(N.frame_count, 0);
    yield* P.wait_frames(2); yield* P.at(0xB2C0);
    st(N.frame_count, 0); st(N.title_page_done, 0);
  };
  // up and down change the letter, left and right the place, RETURN ends it: false when the music has
  // ended first
  P.spell_name = function* (at) {
    const colour = (y, c) => P.wr(at + 0x6400 + y, c), T = N.typed_name;
    let y = 0;
    for (;;) {
      M[at + y] = M[T + y];
      const s = M[N.joystick] & 15;
      if (s !== 15) {
        if (!(s & 1)) { if (++M[T + y] >= 0x9C) M[T + y] = 0x80; }
        else if (!(s & 2)) { if (--M[T + y] < 0x80) M[T + y] = 0x9B; }
        else if (!(s & 4)) { colour(y, 0); y = Math.max(y - 1, 0); }
        else { colour(y, 0); y = Math.min(y + 1, 7); }
        st(N.frame_count, 0); colour(y, 6);
        yield* P.wait_frames(2);
        colour(y, 0);
        yield* P.wait_frames(5);
        continue;
      }
      while ((M[N.joystick] & 15) === 15) {
        if (!(M[N.music_playing] & 0x80)) return false;
        colour(y, M[N.frame_count] & 2 ? 6 : 0);
        if (M[N.return_pressed] & 0x80) { colour(y, 0); P.store_high_score(); return true; }
        yield* P.turn();
      }
    }
  };
  P.store_high_score = () => {
    const p = M[N.table_place];
    for (let y = 0; y < 8; y++) M[N.high_score_names + 2 * p + y] = M[N.typed_name + y];
    for (let y = 0; y < 4; y++) M[N.high_scores + p + y] = M[N.score_low + y];
    M[N.high_score_cities + (p >> 2)] = (M[N.current_level] >> 1) + 1 | 0xA0;
  };
  // the place, four to a row, and the lower rows moved down for it
  P.find_place = () => {
    let row = 3;
    const beats = r => { for (let i = 3; i >= 0; i--) { const a = M[N.high_scores + 4 * r + i], b = M[N.score_low + i]; if (a !== b) return a < b; } return false; };
    while (row >= 0 && beats(row)) row--;
    row++;
    const p = M[N.table_place] = 4 * row;
    if (row === 4) { M[N.earned_place] = 0; return; }
    if (row < 3) {
      for (let y = 11; y >= p; y--) M[N.high_scores_2 + y] = M[N.high_scores + y];
      for (let y = 23; y >= 2 * p; y--) M[N.high_score_names_2 + y] = M[N.high_score_names + y];
      for (let y = 2; y >= row; y--) M[N.high_score_city_2 + y] = M[N.high_score_cities + y];
      M[N.shift_limit] = row;
    }
    M[N.earned_place] = 0xFF;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
