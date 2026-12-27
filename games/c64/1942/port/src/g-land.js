// The landscape ($14C2, $1D9E-$1FCF): a stage is a list of records, each a piece of map with its
// colours, stored last first. The window of 22 rows moves up them a row at a time.
(function (root) {
'use strict';
const N = root.Play1942Names;
root.Play1942Groups.land = function (P) {
  const M = P.M, r = P.r, w = P.w;

  P.set_stage_pointers = () => {
    const x = 2 * M[N.stages_left];
    M[N.record_pointer] = M[N.stage_landscapes + x]; M[N.record_pointer_high] = M[N.stage_landscapes_high + x];
    w(N.wave_pointer, M[N.stage_waves + x]); w(N.wave_pointer_high, M[N.stage_waves_high + x]);
  };
  // what the window's bottom and its top both take from a record: the map, its last row, how often it
  // repeats, the colours, the character set. Returns the flags
  const record = (p, row, repeats) => {
    M[N.map_base] = M[p]; M[N.map_base_high] = M[p + 1]; M[row] = M[p + 2]; M[repeats] = M[p + 3];
    M[N.landscape_colour_1] = M[p + 4]; M[N.landscape_colour_2] = M[p + 5]; M[N.background_colour] = M[p + 6];
    M[N.d018_value] = M[N.charset_choice + (M[p + 7] & 1)];
    return M[p + 7];
  };
  P.read_landscape_record = () => {
    const flags = record(P.word(N.record_pointer), N.map_row, N.repeats_left);
    if (flags & 0x20) M[N.stage_done] = 1;
    if (flags & 0x40) w(N.wave_wanted, 1);
  };
  // the record above the window: at the carrier that ends the stage the plane flies itself
  P.read_record_ahead = () => {
    const flags = record(P.word(N.ahead_pointer), N.ahead_row, N.ahead_repeats);
    if (!(flags & 0x20)) return;
    M[N.stage_ending] = 1; M[N.controls_on] = 0;
    if (r(N.left_wingman_state) !== 3) w(N.left_wingman_state, 2);
    if (r(N.right_wingman_state) !== 3) w(N.right_wingman_state, 2);
  };
  P.next_record = () => P.setWord(N.record_pointer, P.word(N.record_pointer) - 8);
  P.next_record_ahead = () => P.setWord(N.ahead_pointer, P.word(N.ahead_pointer) - 8);

  // the map address each screen row shows, from the bottom row up, then the window on by a row
  P.advance_map = function* () {
    M[N.ahead_row] = M[N.map_row]; M[N.ahead_repeats] = M[N.repeats_left];
    P.setWord(N.ahead_pointer, P.word(N.record_pointer));
    M[N.stage_done] = 0;
    P.setWord(N.map_base, P.word(P.word(N.record_pointer)));
    for (let row = 0x18; row >= 3; row--) {
      M[N.row_or_length] = row;
      while (M[N.ahead_row] & 0x80) P.piece_ahead();
      P.set_row_source(row);
    }
    M[N.row_or_length] = 2;
    if (P.dec(N.map_row) & 0x80) {
      if (P.dec(N.repeats_left)) M[N.map_row] = M[P.word(N.record_pointer) + 2]; else { P.next_record(); P.read_landscape_record(); }
    }
    if (!M[N.stage_done]) return;
    if (P.dec(N.stages_left) === 0) { M[N.stages_left] = 0x18; P.inc(N.pickup_extra); }
    yield* P.next_stage();
  };
  // the piece once more, or the next record's
  P.piece_ahead = () => {
    if (P.dec(N.ahead_repeats) === 0) { P.next_record_ahead(); P.read_record_ahead(); return; }
    const p = P.word(N.ahead_pointer);
    M[N.ahead_row] = M[p + 2]; P.setWord(N.map_base, P.word(p));
  };
  P.set_row_source = row => {
    const x = M[N.ahead_row], a = P.word(N.map_base) + (M[N.times_38_low + x] | M[N.times_38_high + x] << 8);
    P.setWord(N.scratch_a, a);
    M[N.row_source_low + row] = a; M[N.row_source_high + row] = a >> 8;
    P.dec(N.ahead_row);
  };
  P.draw_landscape = function* () {
    yield* P.advance_map();
    // between two rows the page's clock may stop and take the player's stick
    for (let row = 3; row < 0x19; row++) { yield { cycles: 0 }; P.draw_landscape_row(row); }
  };
  P.draw_landscape_row = row => {
    M[N.scratch_a] = M[N.row_address_low + row]; M[N.scratch_b] = M[N.row_address_high + row];
    M[N.fill_or_argument] = M[N.row_source_low + row]; M[N.pointer_high] = M[N.row_source_high + row];
    const to = P.word(N.scratch_a), from = P.word(N.fill_or_argument);
    for (let y = 0x26; y > 0; y--) M[to + y] = M[from + y];
  };

  // --- from one stage to the next
  P.next_stage = function* () {
    yield* P.begin_stage();
    P.read_landscape_record(); P.reset_hit_points(); P.clear_shots(); P.reset_kill_counts();
    if (!(P.inc(N.stages_done) & 3)) P.inc(N.fire_bonus);
    w(N.left_wingman_on, 0); w(N.right_wingman_on, 0);
    P.draw_lives_and_rolls();
    M[N.controls_on] = 1;
    P.reset_wingmen();
    P.vic(0x25, 1);
    if (M[N.wide_gun_kept]) M[N.wide_gun] = M[N.wide_gun_kept];
  };
  P.begin_stage = function* () {
    P.set_stage_pointers(); P.clear_enemies();
    if (r(N.stage_finished)) {
      M[N.scroll_on] = 0;
      yield* P.silence_voices();
      P.play_stage_end_tune(); P.total_kills();
      w(N.scroll_fine, 10);
      yield* P.show_overlay(4, 0xFF, 0xFF);
      yield* P.silence_voices();
      P.play_title_tune();
      M[N.scroll_on] = 1;
    }
    w(N.stage_finished, 0); M[N.stage_ending] = 0;
    yield* P.show_overlay(3, M[N.stages_left], 6);
    P.centre_player();
  };

  // --- the tables made at the start: the screen's rows, and the multiples of a map row's 38
  P.build_row_table = () => {
    for (let x = 0; x < 0x1A; x++) { const a = 0x4400 + 40 * x; M[N.row_address_low + x] = a; M[N.row_address_high + x] = a >> 8; }
    P.setWord(N.scratch_a, 0x4400 + 40 * 0x1A);
  };
  P.build_map_row_table = () => {
    for (let x = 0; x < 128; x++) { M[N.times_38_low + x] = 38 * x; M[N.times_38_high + x] = 38 * x >> 8; }
    P.setWord(N.scratch_a, 38 * 128);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
