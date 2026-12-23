// The panel in a race ($0720, $251F, $9A2A-$9D2B, $B37F-$B4A1, $EF21): speed, clock, score, flags,
// the map's marker, the start lights and the messages that flash.
(function (root) {
'use strict';
const N = root.BuggyNames;
root.BuggyGroups.panel = function (P) {
  const M = P.M, col = P.col;
  const copy = (from, to, n) => { for (let i = 0; i < n; i++) M[to + i] = M[from + i]; };
  const paint = (to, n, c) => { for (let i = 0; i < n; i++) col(to + i, c); };
  // a big digit is two characters, $47/$48 for 0 up to $59/$5A for 9
  const digit = (a, by) => { M[a] += by; M[a + 1] += by; };
  const setDigit = (a, v) => { M[a] = 0x47 + 2 * v; M[a + 1] = 0x48 + 2 * v; };

  P.read_bend_stream = () => {
    M[N.stream_ptr_hi] = M[N.bend_stream_hi]; M[N.stream_ptr_lo] = M[N.bend_stream_lo];
    const p = P.word(N.stream_ptr_lo);
    if (M[p] !== M[N.distance_hi] || M[p + 1] !== M[N.distance_lo]) return;
    M[N.bend_pending] = M[p + 2];
    M[N.bend_stream_lo] = p + 3; M[N.bend_stream_hi] = p + 3 >> 8;
  };
  P.update_speedometer = () => {
    const up = M[N.target_speed] > M[N.shown_speed];
    if (M[N.target_speed] === M[N.shown_speed] || M[N.shown_speed] === (up ? 0xE2 : 0)) return;
    M[N.shown_speed] += up ? 1 : -1;
    for (let x = 4; x >= 0; x -= 2) {
      const a = 0x44BE + x;
      digit(a, up ? 2 : -2);
      if (M[a] !== (up ? 0x5B : 0x45)) return;
      setDigit(a, up ? 0 : 9);
    }
  };
  P.count_down_clock = () => {
    if (M[N.lights_left] || P.dec(N.clock_frames) || !M[N.time_left]) return;
    M[N.clock_frames] = M[N.clock_rates + (M[N.clock_rate_course_offsets + M[N.course]] + M[N.leg_number] & 255)];
    M[N.time_left]--;
    digit(0x4464, -2);
    if (M[0x4464] === 0x45) { setDigit(0x4464, 9); digit(0x4462, -2); }
    M[N.time_copy] = M[N.time_left];
  };
  P.add_leg_time = () => {
    const leg = M[N.leg_number], gates = M[N.time_flag_column];
    M[N.time_left] += gates + M[N.extend_digit_offsets + leg];
    if (gates) {
      for (let x = gates; x; x--) {
        digit(0x4464, 2);
        if (M[0x4464] === 0x5B) { setDigit(0x4464, 0); digit(0x4462, 2); }
      }
      M[N.extend_time_timer] = 0x0E;
    }
    digit(0x4462, 2 * (M[N.extend_digit_chars + leg] || 256));
  };

  // --- the flags, five boxes to fill in the order shown
  P.show_taken_flags = () => {
    if (M[N.flag_taken_pending]) {
      M[N.flag_taken_pending]--;
      M[N.flags_taken]++;
      const x = M[N.flag_box_column];
      M[0x443F + x] = 0x73; M[0x4440 + x] = 0x41; M[0x4441 + x] = 0x61;
      copy(N.flag_box_chars + x, 0x4467 + x, 3);
      M[N.flag_box_column] = x + 3;
      if (x + 3 === 0x0F) {
        M[N.flag_box_column] = M[N.flags_taken] = 0;
        M[N.score_hundreds_to_add] = 0x14;
        P.play_tune(3);
        M[N.flag_order_off] = 0xA0;
        copy(N.flag_box_row_1, 0x443F, 15); copy(N.flag_box_row_2, 0x4467, 15);
      }
    }
    P.rotate_flag_order();
  };
  P.rotate_flag_order = () => {
    if (!M[N.flag_order_off]) return;
    M[N.flag_order_off]--;
    if (P.inc(N.flag_rotate_timer) !== 6) return;
    for (const a of [N.flag_order, N.flag_order + 5]) { const first = M[a]; copy(a + 1, a, 4); M[a + 4] = first; }
    M[N.flag_rotate_timer] = 0;
    for (let i = 0; i < 5; i++) paint(0xD83F + 3 * i, 3, M[N.flag_order + 5 + i]);
  };
  P.update_flag_change = y => {
    const end = () => { M[N.slot_object_type + y] = 0; };
    const tune = M[N.current_tune];
    if (!tune) P.play_tune(2); else if (tune === 3) return end();
    if (!P.dec(N.flag_change_timer_lo) && !P.dec(N.flag_change_timer_hi)) return end();
    if (!M[N.flag_order_off]) return end();
    for (let x = 2; x < 8; x++) {
      const type = M[N.slot_object_type + x];
      if (type >= 2 && type < 7) M[N.race_sprite_colour + x] = M[N.flag_order + 5 + (x - 2) % 5] - 8;
    }
  };

  // --- time gates and EXTEND TIME
  P.update_panel_time = () => {
    if (M[N.extend_time_timer]) { P.add_to_score(); return P.show_extend_time(); }
    if (!M[N.lights_left]) { paint(0xD90E, 6, M[N.time_flash_colour] | 8); M[N.time_flash_colour]++; }
    if (M[N.time_gates_pending]) {
      M[N.time_gates_pending]--;
      const x = M[N.time_flag_column];
      M[0x450E + x] = 0x64; M[0x450F + x] = 0x65; M[0x4536 + x] = 0x77; M[0x4537 + x] = 0x78;
      paint(0xD936 + x, 2, 9);
      M[N.time_flag_column] = x + 2;
    }
    P.add_to_score();
  };
  P.show_extend_time = () => {
    if (!M[N.time_flag_column]) return;
    if (M[N.extend_time_timer] === 0x80) { M[N.time_flag_column] = M[N.extend_time_timer] = 0; return; }
    const n = P.inc(N.extend_time_timer);
    if ((n & 0x1F) === 0x1F) { M.fill(0x20, 0x450E, 0x4515); M.fill(0x20, 0x4536, 0x453D); }
    else if ((n & 0x0F) === 0x0F) {
      copy(N.extend_time_text, 0x450E, 7); copy(N.extend_time_text + 7, 0x4536, 7);
      paint(0xD90E, 7, 1); paint(0xD936, 7, 1);
      M[0x453C] = M[N.time_flag_column] + 0x30;
    }
  };

  // --- the score, a step a frame: tens first, then hundreds. The map's marker follows
  P.add_to_score = () => {
    const tens = M[N.score_tens_to_add], hundreds = M[N.score_hundreds_to_add];
    if (tens || hundreds) {
      M[tens ? N.score_tens_to_add : N.score_hundreds_to_add]--;
      for (let x = tens ? 3 : 2; x >= 0; x--) {
        if (P.inc(0x44DE + x) !== 0x3A) break;
        M[0x44DE + x] = 0x30;
      }
    }
    P.move_map_marker();
  };
  P.move_map_marker = () => { if (!P.dec(N.map_blink_timer)) P.step_map_marker(); };
  P.step_map_marker = () => {
    M[N.map_blink_timer] = 8;
    P.setWord(N.call_ptr_lo, P.word(N.map_marker_lo));
    const at = P.word(N.call_ptr_lo);
    if (!M[N.map_units_to_move]) { P.wr(at, (P.rd(at) & 9) === 9 ? 0x0A : 9); return; }
    M[N.map_units_to_move]--;
    P.wr(at, 0x0A);
    const x = M[N.map_move_index]++;
    if (!M[N.course] && M[N.map_move_index] === 0x32) {   // once round Offroad: the map as at the start
      M[N.map_move_index] = 0;
      for (let row = 0; row < 6; row++) paint(0xD850 + 40 * row, 17, 9);
      col(0xD833, 9); col(0xD834, 9);
      return;
    }
    const v = M[P.word(0x9CDD) + x];
    if (v & 0x80) M[N.map_move_scratch] = -v;
    P.setWord(N.map_marker_lo, P.word(N.map_marker_lo) + (v & 0x80 ? v - 256 : v));
  };

  // --- the start, and the end
  P.start_lights = () => {
    if (!M[N.lights_left] || P.dec(N.light_timer)) return;
    M[N.light_timer] = 0x40;
    const light = (c, x) => { paint(0xD90F + x, 2, c); paint(0xD937 + x, 2, c); };
    const n = P.dec(N.lights_left);
    if (n === 3) { P.play_tune(0x0A); light(0x0A, 0); }
    else if (n === 2) { light(8, 0); light(0x0F, 2); }
    else if (n === 1) { light(8, 2); light(0x0D, 4); }
    else for (const a of [0x450F, 0x4537, 0x455F]) M.fill(0, a, a + 9);
  };
  P.flash_goal_message = () => {
    if (!M[N.goal_message_state] || P.dec(N.big_message_timer)) return;
    M[N.big_message_timer] = 0x10;
    if (M[N.goal_message_state] === 1) {
      M[N.goal_message_state]++;
      for (const a of [0x459E, 0x45C6, 0x45EE]) M.fill(0x20, a, a + 14);
      return;
    }
    M[N.goal_message_state]--;
    [0x459E, 0x45C6, 0x45EE].forEach((a, i) => { copy(N.big_message_rows + 14 * i, a, 14); paint(a + 0x9400, 14, 1); });
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
