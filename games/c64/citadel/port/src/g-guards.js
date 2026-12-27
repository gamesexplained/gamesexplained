// The traps and the guards, in the main program, each step once in four frames ($2875-$29D3,
// $2B3A-$3176).
(function (root) {
'use strict';
const N = root.CitadelNames;
root.CitadelGroups.guards = function (P) {
  const M = P.M, io = P.io, st = P.store, rd = P.irqByte;
  const CENTRE = 0x0F, HAZARD = l => l === 0x0C || l === 0x0D;
  const status = t => P.word(N.trap_status) + t;

  // --- traps come into view, and traps asked to open
  P.find_traps = function* () {
    if (rd(N.frame_phase) !== 1 || rd(N.traps_searched) & 0x80) return;
    yield* P.at(0x287F); P.list_visible_traps();
    yield* P.at(0x2882); P.open_next_trap();
    st(N.traps_searched, 0xFF);
  };
  P.list_visible_traps = () => {
    for (let x = 15; x >= 0; x--) { st(N.queued_trap + x, 0xFF); st(N.queued_source + x, 0xFF); }
    M[N.queue_length] = 0;
    const c = M[N.scroll_column], r = M[N.scroll_row], low = v => (v & 0x80 ? 0 : v);
    const l = M[N.view_left] = low(c - 3 & 255), right = M[N.view_right] = c + 0x26 & 255;
    const t = M[N.view_top] = low(r - 1 & 255), b = M[N.view_bottom] = r + 0x16 & 255;
    const columns = P.word(N.trap_columns), rows = P.word(N.trap_rows), S = status(0);
    // the list is sorted from left to right, and ends at a status of 0
    let y = 0;
    while (l > M[columns + y]) if (!M[S + ++y]) return;
    do {
      if (right < M[columns + y]) return;
      if (M[rows + y] < t || M[rows + y] > b) continue;
      const s = M[S + y], type = s & 0x1F;
      if ((s & 0x60) !== 0x40 && (type >= 0x10 || type < 0x0A || s & 0x20)) continue;
      const x = ++M[N.queue_length], h = (M[columns + y] + 3 - M[N.scroll_column] & 255) << 3;
      st(N.queued_trap + x, y);
      M[N.queued_carry] = h >> 8;
      st(N.queued_x + x, (h & 255) + 4); st(N.queued_x_high + x, h + 4 >> 8);
      st(N.queued_y + x, (M[rows + y] + 1 - M[N.scroll_row] << 3) + 0x36);
    } while (M[S + ++y]);
  };
  // one lid at a time: the next request marks its trap open for good and scores a hundred
  P.open_next_trap = () => {
    if (M[N.lid_busy] & 0x80 && (!(M[N.lid_started] & 0x80) || M[N.lid_opening] & 0x80)) {
      M[N.lid_busy] = 0;
      if (!(M[N.lid_started] & 0x80)) { st(N.opening_queue + M[N.queue_tail], 0xFF); st(N.lid_started, 0xFF); }
    }
    if (!(M[N.opening_queue + M[N.queue_tail]] & 0x80) || M[N.probe_active] & 0x80) return;
    let x = M[N.queue_head];
    do {
      x = x + 1 & 15;
      if (!(M[N.opening_queue + x] & 0x80)) break;
      if (x === M[N.queue_head]) return;
    } while (true);
    M[N.queue_tail] = x;
    const o = M[N.opening_queue + x];
    st(N.queued_source + ++M[N.queue_length], o);
    const a = status(M[N.object_trap + o]);
    st(a, M[a] | 0x80);
    M[N.points_low] = 0; M[N.points_high] = 1; P.add_score();
    st(N.effect_request_3, M[N.lid_sound]); M[N.lid_busy] = 0xFF;
  };

  // --- the guards' round, given up when the frame is over
  P.run_guards = function* () {
    if (rd(N.guards_done) & 0x80 || rd(N.frame_phase) !== 3 || !(rd(N.quarter_3_drawn) & 0x80)) return;
    const steps = [[0x2B48, 'move_guard'], [0x2B51, 'animate_beams'], [0x2B5A, 'fire_or_launch'], [0x2B63, 'check_traps'], [0x2B6C, 'steer_homers']];
    for (const [at, step] of steps) {
      if (at !== 0x2B48) { yield* P.at(at - 6); if (rd(N.frame_phase) !== 3) break; }
      yield* P.at(at);
      P[step]();
    }
    st(N.guards_done, 0xFF);
  };
  const put = (a, v) => { M[a] = v; };
  // how far the Monitor's cell, or another, is from object x's
  P.distance_from = (x, cx, cy) => {
    put(N.from_cell_x, M[N.object_cell_x + x]); put(N.from_cell_y, M[N.object_cell_y + x]); put(N.to_cell_x, cx); put(N.to_cell_y, cy);
    P.measure_distance();
  };
  P.measure_distance = () => {
    for (const [f, t, d, s] of [[N.from_cell_x, N.to_cell_x, N.distance_x, N.sign_x], [N.from_cell_y, N.to_cell_y, N.distance_y, N.sign_y]]) {
      const v = M[f] - M[t];
      M[d] = Math.abs(v); M[s] = v < 0 ? 0x80 : 0;
    }
  };
  // the object after the last one served, downwards and round: each call of the function gives the
  // next, and -1 once it is back at the last, which then moves on by one
  const turns = last => {
    let x = M[last];
    return () => {
      x = x - 1 & 0x80 ? 15 : x - 1;
      if (x !== M[last]) return x;
      M[last] = x - 1 & 0x80 ? 15 : x - 1;
      return -1;
    };
  };

  P.fire_or_launch = () => {
    if (M[N.monitor_dying] & 0x80) return;
    M[N.guard_room] = 4; M[N.shot_room] = 2;
    for (let y = 15; y >= 0; y--) {
      const type = M[N.object_type + y];
      if (type >= 0x28) M[N.shot_room]--; else if (type >= 0x20) M[N.guard_room]--;
      if (M[N.object_fire_delay + y]) st(N.object_fire_delay + y, M[N.object_fire_delay + y] - 1);
    }
    if (!M[N.guard_room] && !M[N.shot_room]) return;
    for (const next = turns(N.last_to_fire); ;) {
      const y = next();
      if (y < 0) return;
      const type = M[N.object_type + y];
      if (M[N.object_fire_delay + y] || M[N.object_moves + y] || M[N.object_captured + y]) continue;
      if (type < 0x10 || type === 0x21 || type === 0x22 || type >= 0x28) continue;
      if (!(type < 0x18 ? P.may_launch(y) : P.may_shoot())) continue;
      P.distance_from(y, M[N.monitor_cell_x], M[N.monitor_cell_y]);
      if (M[N.distance_x] >= 4 || M[N.distance_y] >= 4) continue;
      M[N.last_to_fire] = y;
      P.launch(y, type);
      return;
    }
  };
  // outside the seventh city, only while the Monitor moves or is told to, and the probe is away
  P.may_shoot = () => {
    if (!M[N.shot_room]) return false;
    if (HAZARD(M[N.current_level])) return true;
    return !(M[N.probe_active] & 0x80) && (M[N.travel_direction] !== CENTRE || (M[N.joystick] & 15) !== CENTRE);
  };
  // a hatch: not while two guards are on its row, nor one in its own cell. The count is guard_room,
  // which starts again from two here
  P.may_launch = y => {
    if (!M[N.guard_room]) return false;
    M[N.guard_room] = 2;
    for (let x = 15; x >= 0; x--) {
      const type = M[N.object_type + x];
      if (type < 0x20 || type >= 0x28 || M[N.object_cell_y + x] !== M[N.object_cell_y + y]) continue;
      if (!--M[N.guard_room]) return false;
      if (M[N.object_cell_x + x] === M[N.object_cell_x + y]) { st(N.object_fire_delay + y, 0x25); return false; }
    }
    return true;
  };
  P.launch = (y, type) => {
    const t = M[N.object_trap + y], hatch = P.word(N.guards_in_hatch) + t;
    let what;
    if (!(t & 0x80) && !(M[hatch] & 0x80)) {
      if (M[hatch]) M[hatch]--;
      else {                                       // an empty one: a Destroyer, when the clock's seconds end in 7
        if ((io.ciaRead(9) & 7) !== 7) return;
        if (!(M[N.random_traps] & 0x80) && M[N.current_level] < 2) return;
        st(N.effect_request_3, 0x13); what = 0x27;
      }
    }
    if (what === undefined) what = M[N.type_launches + type - 0x10];
    M[N.launch_type] = what;
    if (what === 0x27) { st(N.effect_request_1, 0x0B); st(N.effect_request_2, 0x0E); }
    let shot = false;
    if (what >= 0x28) {
      P.aim_shot(what);
      if (!(M[N.shot_lined_up] & 0x80)) return;
      const e = 2 * (what - 0x28) + 3;
      st(N.effect_request_1, e); st(N.effect_request_2, e + 1);
      shot = true;
    }
    const x = ++M[N.queue_length];
    if (shot) { st(N.queued_speed_x + x, M[N.aim_speed_x]); st(N.queued_speed_y + x, M[N.aim_speed_y]); }
    st(N.queued_source + x, y); st(N.queued_trap + x, 0); st(N.queued_type + x, what);
    st(N.object_fire_delay + y, M[N.type_fire_delay + M[N.object_type + y]]);
  };
  // along a row or a column, along a diagonal, or either, and only when the Monitor is on the line
  P.aim_shot = what => {
    M[N.shot_lined_up] = M[N.aim_speed_x] = M[N.aim_speed_y] = 0;
    const v = M[N.type_speed + what], ways = M[N.shot_directions + what - 0x28], dx = M[N.distance_x], dy = M[N.distance_y];
    if (ways & 1 && !dy) M[N.aim_speed_x] = v | M[N.sign_x];
    else if (ways & 1 && !dx) M[N.aim_speed_y] = v | M[N.sign_y];
    else if (ways & 2 && dx === dy) { M[N.aim_speed_x] = v | M[N.sign_x]; M[N.aim_speed_y] = v | M[N.sign_y]; }
    else return;
    M[N.shot_lined_up] = 0xFF;
  };
  P.steer_homers = () => {
    for (let y = 15; y >= 0; y--) if (M[N.object_type + y] === 0x2D && !M[N.object_fire_delay + y]) P.aim_homer(y);
    M[N.homer_index] = 0xFF;
  };
  // one pixel a frame along the longer distance, and nothing along the other
  P.aim_homer = y => {
    const dy = M[N.object_y + y] - M[N.monitor_y], tx = P.half(N.monitor_x_high, N.monitor_x), dx = P.half(N.object_x_high + y, N.object_x + y) - tx;
    const ay = M[N.homer_distance_y] = Math.abs(dy) >> 1, ax = M[N.homer_distance_x] = Math.abs(dx);
    M[N.homer_target_x] = tx;
    M[N.homer_sign_y] = dy < 0 ? 0x80 : 0; M[N.homer_sign_x] = dx < 0 ? 0x80 : 0;
    st(N.object_speed_x + y, (ax > ay ? 1 : 0) | M[N.homer_sign_x]); st(N.object_speed_y + y, (ay > ax ? 1 : 0) | M[N.homer_sign_y]);
    st(N.object_fire_delay + y, 0x0A);
  };

  // --- one guard a round goes a cell on, or the captured robot, when it is out of its place
  P.move_guard = () => {
    let x = P.robot_to_move();
    if (x < 0) {
      for (const next = turns(N.last_to_move); ;) {
        x = next();
        if (x < 0) return;
        const type = M[N.object_type + x];
        if (M[N.object_moves + x] || type >= 0x28 || type < 0x20 || M[N.object_picture + x] < M[N.type_loop_picture + type]) continue;
        // past the eighth city, and in the seventh, one that has just fired does not wait
        if (M[N.deeper_level] & 0x80 || HAZARD(M[N.current_level]) || !M[N.object_fire_delay + x]) break;
      }
    }
    const captured = M[N.object_captured + x] & 0x80;
    if (captured) {
      const d = M[N.robot_locked] & 0x80 ? M[N.locked_direction] : M[N.fire_direction];
      P.distance_from(x, M[N.monitor_cell_x] + M[N.direction_x + d], M[N.monitor_cell_y] + M[N.direction_y + d]);
    } else P.distance_from(x, M[N.monitor_cell_x], M[N.monitor_cell_y]);
    M[N.last_to_move] = x;
    const type = M[N.object_type + x];
    if (type !== 0x21) {
      const near = M[N.keep_distance] = type === 0x22 || captured ? 1 : 3;
      if (M[N.distance_x] < near && M[N.distance_y] < near) return;
    }
    P.choose_step(x);
    if (!(M[N.step_found] & 0x80)) return;
    const vx = M[N.aim_speed_x], vy = M[N.aim_speed_y];
    st(N.object_speed_x + x, vx); st(N.object_speed_y + x, vy);
    st(N.object_cell_x + x, M[N.step_cell_x]); st(N.object_cell_y + x, M[N.step_cell_y]);
    st(N.object_moves + x, (vx & 0x7F) === 2 || (vy & 0x7F) >= 2 ? 0x10 : 0x20);
  };
  P.robot_to_move = () => {
    if (M[N.travel_direction] === CENTRE && (M[N.joystick] & 15) === CENTRE) return -1;
    for (let x = 15; x >= 0; x--) {
      if (!(M[N.object_captured + x] & 0x80)) continue;
      if (M[N.object_type + x] < 0x20) return -1;
      if (!M[N.object_moves + x]) return x;
    }
    return -1;
  };
  // the next cell for x: along the longer distance, then along the other. The guard's own turn_choice
  // flips each time, and with it whether a second try goes round by the other side
  P.choose_step = x => {
    M[N.step_found] = M[N.second_try] = 0;
    M[N.guard_turn_choice + x] ^= 0xFF;
    const captured = M[N.object_captured + x] & 0x80, v = captured ? 2 : M[N.type_speed + M[N.object_type + x]];
    for (let second = false; ; second = true) {
      M[N.aim_speed_x] = M[N.aim_speed_y] = 0;
      let across = M[N.distance_x] >= M[N.distance_y];
      if (second) {
        if (M[N.guard_turn_choice + x] & 0x80) {
          if (!M[N.distance_x]) M[N.sign_x] ^= 0x80; else if (!M[N.distance_y]) M[N.sign_y] ^= 0x80;
        }
        across = !across;
      }
      if (across) M[N.aim_speed_x] = v | M[N.sign_x]; else M[N.aim_speed_y] = v | M[N.sign_y];
      M[N.step_cell_x] = M[N.object_cell_x + x]; M[N.step_cell_y] = M[N.object_cell_y + x];
      if (M[N.aim_speed_x] & 0x7F) { if (M[N.aim_speed_x] & 0x80) M[N.step_cell_x]++; else M[N.step_cell_x]--; }
      else if (M[N.aim_speed_y] & 0x80) M[N.step_cell_y]++; else M[N.step_cell_y]--;
      if (P.step_open(x, captured)) { M[N.step_found] = 0xFF; return; }
      if (second) return;
      M[N.second_try] = 0xFF;
    }
  };
  // whether x may enter step_cell: nothing of the Monitor's, no crowd on the row, no object, no wall
  P.step_open = (x, captured) => {
    const cx = M[N.step_cell_x], cy = M[N.step_cell_y];
    if ((captured || M[N.object_type + x] !== 0x21) && M[N.monitor_cell_x] === cx && M[N.monitor_cell_y] === cy) return false;
    M[N.guard_room] = 2;
    for (let y = 15; y >= 0; y--) {
      const type = M[N.object_type + y];
      if (type === 0 || type === 2 || type === 3 || M[N.object_cell_y + y] !== cy) continue;
      if (type >= 0x20 && type < 0x28 && y !== M[N.last_to_move] && !--M[N.guard_room] && !captured) return false;
      if (M[N.object_cell_x + y] === cx && (!captured || type < 0x10)) return false;
    }
    M[N.cell_pointer] = P.cell_row(cy); M[N.cell_pointer_high] = cx | 0x80;
    return M[P.word(N.cell_pointer)] < (captured ? M[N.robot_wall_char] : 0x80);
  };

  // one shut trap a round, opened when the Monitor is near enough. The eighth city's guns and hatches
  // wait until it comes to a pod or a switch, and then all may open for a second
  P.check_traps = () => {
    let x;
    for (const next = turns(N.last_trap_checked); ;) { x = next(); if (x < 0) return; if (M[N.object_type + x] === 1) break; }
    const y = M[status(M[N.object_trap + x])] & 0x1F;
    P.distance_from(x, M[N.monitor_cell_x], M[N.monitor_cell_y]);
    M[N.last_trap_checked] = x;
    const within = n => M[N.distance_x] < n && M[N.distance_y] < n;
    if (M[N.current_level] < 0x0E) { if (!within(M[N.type_alert_distance + y])) return; }
    else if (M[N.gothic_trap_wait] & 0x80 || M[N.frame_count] >= 0x32) {
      M[N.gothic_trap_wait] = 0xFF;
      if (y >= 0x10 || !within(2)) return;
      M[N.gothic_trap_wait] = 0; st(N.frame_count, 0);
    }
    for (let q = 15; q >= 0; q--) if (M[N.opening_queue + q] === x) return;
    M[N.queue_head] = M[N.queue_head] + 1 & 15;
    st(N.opening_queue + M[N.queue_head], x);
  };

  // --- the forcefields: lit on alternate rounds, and the fourth city's off for twenty in forty
  P.animate_beams = () => {
    const l = M[N.current_level];
    let dark = false;
    if (l >= 6 && l < 8) {
      if (--M[N.beam_rest_count] & 0x80) {
        M[N.beam_rest_count] = 0x14; M[N.beams_resting] ^= 0xFF;
        if (!(M[N.beams_resting] & 0x80)) { st(N.effect_request_1, 0x1E); st(N.effect_request_2, 0x1F); }
      }
      dark = (M[N.beams_resting] & 0x80) !== 0;
    }
    if (!dark) { M[N.beam_flicker] ^= 0xFF; dark = !(M[N.beam_flicker] & 0x80); }
    for (let x = 7; x >= 0; x--) for (const [to, from] of [[N.beam_characters, N.beam_picture], [N.beam_character_2, N.beam_picture_2],
      [N.beam_character_3, N.beam_picture_3], [N.beam_character_4, N.beam_picture_4]]) M[to + x] = M[(dark ? N.floor_character : from) + x];
    M[N.beam_first_char] = M[N.beam_kills_from] = M[N.robot_wall_char] = dark ? 0x80 : 0x7C;
    if (M[N.doors_to_redraw] & 0x80) P.redraw_doors();
    if (!(--M[N.shaft_pulse_delay] & 0x80)) return;
    M[N.shaft_pulse_delay] = 1; M[N.shaft_pulse] ^= 0xFF;
    const H = P.word(N.level_header);
    M[N.column_low_bits] = 0;
    for (const at of [8, 0x0A]) {
      const c = M[H + at];
      if (at === 0x0A) M[N.column_low_bits] = 0;
      if (!c) continue;
      M[N.column_low_bits] = c << 6; M[N.map_pointer_high] = c >> 2 | 0x80; M[N.map_pointer] = M[H + at + 1] | c << 6 & 255;
      P.pulse_shaft();
    }
  };
  // the doorways a switch has just turned on or off
  P.redraw_doors = () => {
    const D = P.word(N.door_switches), C = P.word(N.door_columns);
    for (let y = 15; y >= 0; y--) {
      M[N.door_index] = y;
      if (M[N.used_switch] !== M[D + y]) continue;
      M[N.redrawn_door] = y;
      M[C + y] = (M[status(M[N.used_switch])] & 7) === 7 ? M[C + y] | 0x80 : M[C + y] & 0x7F;
      P.draw_beam(y);
    }
    M[N.door_index] = 0xFF;
    st(N.doors_to_redraw, 0);
  };
  P.pulse_shaft = () => {
    const to = P.word(N.map_pointer), from = M[N.shaft_pulse] & 0x80 ? N.shaft_characters_b : N.shaft_characters;
    for (let x = 3; x >= 0; x--) M[to + M[N.shaft_cells + x]] = M[from + x];
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
