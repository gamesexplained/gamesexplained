// The sixteen objects: placed, moved and taken away in the frame's interrupt ($186C-$1AFA, $20F6), and
// tested by the main program against the Monitor, the captured robot, the probe and the screen
// ($1AFB-$1FA3).
(function (root) {
'use strict';
const N = root.CitadelNames;
root.CitadelGroups.objects = function (P) {
  const M = P.M, io = P.io, st = P.store, half = P.half;
  const status = t => P.word(N.trap_status) + t;

  // --- in the interrupt
  P.place_or_remove = () => (M[N.frame_phase] ? P.remove_offscreen() : P.place_queued());
  // the spawn queue: a launch, a trap to open, or a trap come into view, each into the next free slot
  P.place_queued = () => {
    let y = 15;
    for (let x = 15; x >= 0; x--) {
      M[N.queue_index] = x;
      const from = M[N.queued_source + x], trap = M[N.queued_trap + x];
      if (!(from & 0x80)) { if (trap & 0x80) P.start_opening(y, x); else y = P.launch_from_object(y, x); }
      else if (!(trap & 0x80)) y = P.place_trap(y, x);
    }
    M[N.queue_index] = 0;
    return y;
  };
  // the next slot down from y with nothing in it, [slot, found]
  const free = y => { for (;;) { if (!M[N.object_type + y]) return [y, true]; y = y - 1 & 255; if (y & 0x80) return [y, false]; } };
  P.launch_from_object = (y0, x) => {
    const [y, found] = free(y0);
    if (!found) return y;
    M[N.object_speed_x + y] = M[N.queued_speed_x + x]; M[N.object_speed_y + y] = M[N.queued_speed_y + x];
    M[N.object_trap + y] = 0xFF; M[N.object_type + y] = M[N.queued_type + x];
    const s = M[N.queued_source + x];
    M[N.launcher_type] = M[N.object_type + s];
    for (const a of [N.object_x, N.object_x_high, N.object_y, N.object_cell_x, N.object_cell_y]) M[a + y] = M[a + s];
    M[N.object_fire_delay + y] = 0x0A;
    P.set_object_looks(M[N.object_type + y], y);
    return y;
  };
  P.start_opening = (y, x) => {
    M[N.saved_slot] = y;
    const s = M[N.queued_source + x], t = M[N.object_trap + s];
    if (!(M[status(t)] & 0x20)) { M[N.lid_started] = 0; return; }   // scrolled away meanwhile
    M[N.lid_x] = M[N.object_x + s]; M[N.lid_x_high] = M[N.object_x_high + s] ? 2 : 0; M[N.lid_y] = M[N.object_y + s];
    M[N.lid_or_probe_picture] = 0x0A; M[N.lid_picture] = M[N.lid_opening] = M[N.lid_started] = 0xFF;
    M[N.object_fire_delay + s] = 4;
    P.set_object_type(t, s);
  };
  P.place_trap = (y0, x) => {
    const [y, found] = free(y0);
    if (!found) return y;
    const h = M[N.queued_x + x] + M[N.fine_scroll_x];
    M[N.object_x + y] = h; M[N.object_x_high + y] = M[N.queued_x_high + x] + (h >> 8);
    M[N.object_y + y] = M[N.queued_y + x] + M[N.fine_scroll_y];
    M[N.object_fire_delay + y] = 0;
    const t = M[N.object_trap + y] = M[N.queued_trap + x];
    if (t === M[N.captured_trap]) M[N.object_captured + y] = 0xFF;
    P.set_object_type(t, y);
    return y;
  };
  // what trap t shows in slot y: an unseen object under a painted lid while it is shut, then what it
  // holds, or an empty pod
  P.set_object_type = (t, y) => {
    M[N.saved_trap] = t;
    M[N.object_cell_x + y] = M[P.word(N.trap_columns) + t] >> 2; M[N.object_cell_y + y] = M[P.word(N.trap_rows) + t] >> 2;
    const s = M[status(t)] |= 0x20;
    if (!(s & 0x80)) {
      M[N.object_picture + y] = 0x0B; M[N.object_colour + y] = M[N.sprite_colour]; M[N.object_type + y] = 1; M[N.saved_trap] = y;
      return;
    }
    let type = s & 0x1F;
    if (type < 0x10 && type >= 0x0A) { M[N.saved_trap] = type; if (!(s & 0x40)) type = 8; }
    M[N.object_type + y] = type;
    P.set_object_looks(type, y);
  };
  P.set_object_looks = (type, y) => {
    M[N.object_strength + y] = M[N.type_hits + type]; M[N.object_animation_delay + y] = M[N.type_animation_rate + type] & 0x7F;
    M[N.object_picture + y] = M[N.type_first_picture + type];
    // how many frames a shot flies
    M[N.object_moves + y] = type < 0x28 ? 0 : type === 0x29 ? 0x18 : type !== 0x2D ? 0x30 : M[N.launcher_type] === 0x25 ? 0x40 : 0x80;
    const t = M[N.object_trap + y];
    M[N.object_colour + y] = M[N.entering_level] & 0x80 ? 0 : M[N.object_colours + (t & 0x80 ? y : t & 15)];
  };
  P.place_carried_robot = y0 => {                  // on from the slot the queue came to
    const type = M[N.carried_robot_type];
    if (type & 0x80) return;
    const [y, found] = free(y0);
    if (!found) return;
    M[N.object_strength + y] = M[N.carried_robot_armour]; M[N.object_type + y] = type;
    M[N.object_animation_delay + y] = M[N.type_animation_rate + type] & 0x7F; M[N.object_picture + y] = M[N.type_first_picture + type];
    M[N.object_captured + y] = M[N.object_trap + y] = 0xFF;
    for (const a of [N.object_moves, N.object_speed_x, N.object_speed_y, N.object_fire_delay, N.object_colour]) M[a + y] = 0;
    M[N.object_x + y] = M[N.monitor_x]; M[N.object_x_high + y] = M[N.monitor_x_high]; M[N.object_y + y] = M[N.monitor_y];
    M[N.object_cell_x + y] = M[N.monitor_cell_x]; M[N.object_cell_y + y] = M[N.monitor_cell_y];
  };
  P.remove_offscreen = () => {
    const out = (x, hi, y) => y < 0x34 || y >= 0xFB || (hi !== 0 && x >= 0x58);
    for (let x = 15; x >= 0; x--) {
      if (!M[N.object_type + x] || !out(M[N.object_x + x], M[N.object_x_high + x], M[N.object_y + x])) continue;
      M[N.object_type + x] = M[N.object_moves + x] = M[N.object_captured + x] = 0; M[N.object_animation_step + x] = 1;
      M[N.object_y + x] = M[N.parked_heights + x];
      const t = M[N.object_trap + x];
      if (t === 0xFF) M[N.object_trap + x] = 0; else M[status(t)] &= 0xDF;
    }
    // the lid's height is not looked at, but the Monitor's: the game's own slip. Its lid put away, the
    // game runs on into the objects' animation, a frame early
    if (M[N.lid_opening] & 0x80 && out(M[N.lid_x], M[N.lid_x_high], M[N.monitor_y])) { P.lid_open(); P.animate_objects(); }
  };
  P.move_objects = () => {
    for (let x = 15; x >= 0; x--) {
      if (M[N.object_type + x] < 0x20) continue;
      if (!M[N.object_moves + x]) { if (M[N.object_type + x] >= 0x28) P.splash(x); continue; }
      M[N.object_moves + x]--;
      const sx = M[N.object_speed_x + x], v = M[N.object_x + x] + (sx & 0x80 ? sx & 0x7F : -sx);
      M[N.object_x + x] = v; if (v < 0 || v > 255) M[N.object_x_high + x] ^= 1;
      const sy = M[N.object_speed_y + x];
      M[N.object_y + x] += sy & 0x80 ? sy & 0x7F : -sy;
    }
  };
  // a shot that has flown its time or met a wall
  P.splash = x => {
    st(N.effect_request_3, 0x1C); st(N.object_type + x, 3); st(N.object_animation_delay + x, 0); st(N.object_animation_step + x, 1);
    st(N.object_picture + x, 0x59); st(N.object_colour + x, 8);
  };

  // --- in the main program, once in four frames each
  // the Monitor's own cell: a lit forcefield, or a shaft with fire pressed on it
  P.check_monitor = () => {
    if (M[N.frame_phase] !== 2 || M[N.monitor_dying] & 0x80) return P.check_probe();
    if (M[N.cell_quarters_left] < 2) {
      M[N.cell_pointer] = P.cell_row(M[N.monitor_cell_y]); M[N.cell_pointer_high] = M[N.monitor_cell_x] | 0x80;
      const c = M[P.word(N.cell_pointer)];
      if (c >= M[N.beam_first_char]) return P.destroy_monitor();
      if (c === 0x6F || c === 0x2E) P.try_shaft(c === 0x2E ? 0xFF : 0);
    }
    P.check_rammed();
  };
  P.try_shaft = city => {
    M[N.next_city_flag] = city;
    if (!(M[N.fire_released] & 0x80)) { if (M[N.fire_ready] & 0x80) return; M[N.fire_released] = 0xFF; }
    if (M[N.joystick] & 0x10 || M[N.shaft_used] & 0x80) return;
    st(N.leaving_by_shaft, 0xFF); M[N.shaft_used] = 0xFF; st(N.frame_count, 0);
  };
  const box = (x, y, w, ow, h, oh) => {            // [left, right, top, bottom] in the game's bytes
    const r = M[N.box_right] = x + w & 255, b = M[N.box_bottom] = y + h & 255;
    return [M[N.box_left] = r - ow & 255, r, M[N.box_top] = b - oh & 255, b];
  };
  const halfX = x => half(N.object_x_high + x, N.object_x + x);
  P.check_rammed = () => {
    if (M[N.leaving_level] & 0x80) return P.check_probe();
    const [l, r, top, bottom] = box(half(N.monitor_x_high, N.monitor_x), M[N.monitor_y], 9, 0x12, 0x11, 0x22);
    let left = 5;
    M[N.checks_left] = 5;
    for (let y = 15; y >= 0; y--) {
      const x = M[N.sprite_order + y];
      if (M[N.object_captured + x] & 0x80 || M[N.object_type + x] < 0x18) continue;
      const h = M[N.object_y + x];
      if (h >= bottom) break;
      if (h < top) continue;
      M[N.checks_left] = --left;
      if (left < 0) break;
      const w = halfX(x);
      if (w < l || w >= r) continue;
      if (M[N.energy] < 4) return P.destroy_monitor();
      M[N.energy] -= 4;
      if (M[N.object_type + x] < 0x20) { M[N.saved_order] = y; M[status(M[N.object_trap + x])] &= 0x9F; }
      P.explode_object(x);
      io.vicWrite(0x27, 0x0F);
    }
    P.check_robot_rams();
  };
  P.destroy_monitor = () => {
    M[N.energy] = 0; st(N.monitor_animation_delay, 0); st(N.monitor_dying, 0xFF); st(N.monitor_animation, 0xFF);
    st(N.effect_request_1, 0); st(N.effect_request_2, 1); st(N.effect_request_3, 2);
  };
  const points = type => { M[N.points_low] = M[N.type_points_low + type - 0x18]; M[N.points_high] = M[N.type_points_high + type - 0x18]; P.add_score(); };
  // the trap an object came from holds nothing now
  const emptied = x => { const t = M[N.object_trap + x]; if (t !== 0xFF) st(status(t), M[status(t)] & 0x9F); };
  const panel = v => { M[N.panel_robot] = M[N.panel_robot + 0x400] = v; };
  P.check_robot_rams = () => {
    let s = 15;
    while (s >= 0 && !(M[N.object_captured + s] & 0x80)) s--;
    if (s < 0) { panel(0x20); return P.check_probe(); }
    M[N.robot_slot] = s;
    const [l, r, top, bottom] = box(halfX(s), M[N.object_y + s], 9, 0x12, 0x11, 0x22);
    for (let x = 15; x >= 0; x--) {
      if (x === s || M[N.object_type + x] < 0x18) continue;
      const h = M[N.object_y + x], w = halfX(x);
      if (h >= bottom || h < top || w < l || w >= r) continue;
      emptied(x);
      points(M[N.object_type + x]);
      P.explode_object(x);
      const a = M[N.object_strength + s];
      if (a < 2) { P.explode_object(s); break; }
      st(N.object_strength + s, a - 1); panel(a - 1 >> 1);
    }
    P.check_probe();
  };
  P.explode_object = x => {
    st(N.object_type + x, 2); st(N.object_captured + x, 0); st(N.object_animation_step + x, 1); st(N.object_animation_delay + x, 1);
    st(N.object_picture + x, 0x59); st(N.object_colour + x, 8); st(N.effect_request_3, 0x0F);
  };
  // the probe, out and on nothing yet: the first thing under it that it can use
  P.check_probe = () => {
    if (!(M[N.probe_active] & 0x80 && M[N.probe_out] & 0x80 && M[N.probe_target] & 0x80)) return;
    const [l, r, top, bottom] = box((M[N.lid_x_high] ? 0x80 : 0) | M[N.lid_x] >> 1, M[N.lid_y], 5, 9, 0x0A, 0x12);
    let left = 5;
    M[N.checks_left] = 5;
    for (let y = 15; y >= 0; y--) {
      const x = M[N.sprite_order + y], type = M[N.object_type + x];
      if (M[N.object_captured + x] & 0x80 || type < 4 || type === 8 || (type >= 0x10 && type < 0x18) || type >= 0x28) continue;
      const h = M[N.object_y + x];
      if (h >= bottom) return;
      if (h < top) continue;
      M[N.checks_left] = --left;
      if (left < 0) return;
      const w = halfX(x);
      if (w < l || w >= r) continue;
      st(N.lid_x, M[N.object_x + x]); if (M[N.object_x_high + x]) st(N.lid_x_high, 2); st(N.lid_y, M[N.object_y + x]);
      st(N.probe_timer, 7); st(N.probe_target, x);
      st(N.icon_wanted, type < 8 ? 6 : type === 0x0A ? 5 : type >= 0x0C && type < 0x10 ? 8 : 7);
      M[N.icon_cost] = M[N.type_energy_cost + type]; st(N.icon_flip, 0); st(N.icon_flip_delay, 0);
      return;
    }
  };

  // what each object stands on, in the characters of the screen: the Monitor's shots are characters
  // too, $FC to $FF, and a lit forcefield's are $7C to $7F
  P.check_background = () => {
    const page = M[N.row_table_pages + M[N.shown_screen]], fine = M[N.fine_scroll_x] >> 1;
    for (const a of [N.hit_test_rows_a, N.hit_test_rows_b, N.hit_test_rows_c]) M[a] = page;
    for (const a of [N.hit_test_fine_a, N.hit_test_fine_b, N.hit_test_fine_c]) M[a] = fine;
    const row = y => { M[N.hit_row_pointer] = M[N.row_addresses_low + y]; M[N.hit_row_pointer_high] = M[(page << 8) + y]; return P.word(N.hit_row_pointer); };
    const column = h => M[N.columns_by_x + (h - fine & 255)];
    // the first of the four characters under a place at or above least, or -1
    const under = (y, h, least) => {
      const at = row(y - M[N.fine_scroll_y] & 255), c = column(h);
      M[N.hit_column_2] = c + 1; M[N.hit_column_3] = c + 0x28; M[N.hit_column_4] = c + 0x29;
      for (const d of [0, 1, 0x28, 0x29]) if (M[at + c + d] >= least) return M[at + c + d];
      return -1;
    };
    if (M[N.lid_opening] & 0x80) {
      // the game takes the wrong bit of the lid's high byte here, so past the middle it looks too far left
      const c = under(M[N.lid_y], half(N.lid_x_high, N.lid_x), 0xFC);
      if (c >= 0) st(N.shot_spent + (c & 3), 0xFF);
    }
    for (let x = 15; x >= 0; x--) {
      const type = M[N.object_type + x];
      if (type < 0x18) continue;
      if (type >= 0x28) {                          // a guard's shot, on a wall
        const at = row(M[N.object_y + x] - M[N.fine_scroll_y] + 4 & 255), c = M[at + column(halfX(x) + 2)];
        if (c >= M[N.shot_wall_char] && c < 0xFC) P.splash(x);
        continue;
      }
      const c = under(M[N.object_y + x], halfX(x), 0x7B);
      if (c >= 0xFC) P.hit_by_shot(x, type, c & 3);
      else if (c >= M[N.beam_kills_from] && c < 0x80) P.lose_object(x);
    }
  };
  P.hit_by_shot = (x, type, s) => {
    if (M[N.shot_spent + s] & 0x80 || M[N.object_captured + x] & 0x80) return;
    st(N.shot_spent + s, 0xFF);
    if (M[N.object_picture + x] < M[N.type_loop_picture + type]) return;   // still coming out of its trap
    st(N.object_strength + x, M[N.object_strength + x] - 1);
    if (M[N.object_strength + x]) { if (M[N.weapon] < 2) return; st(N.object_strength + x, M[N.object_strength + x] - 1); if (M[N.object_strength + x]) return; }
    points(type);
    P.lose_object(x);
  };
  P.lose_object = x => { P.explode_object(x); emptied(x); };

  // points, in decimal; and another Monitor for each ten thousand
  P.add_score = () => {
    const was = M[N.old_ten_thousands] = M[N.score_high];
    let c;
    [M[N.score_low], c] = P.bcd(M[N.score_low], M[N.points_low], 0);
    [M[N.score_middle], c] = P.bcd(M[N.score_middle], M[N.points_high], c);
    [M[N.score_high], c] = P.bcd(M[N.score_high], 0, c);
    if (M[N.score_high] === was) return;
    M[N.monitors_left]++;
    M[N.panel_monitors] = M[N.panel_monitors + 0x400] = Math.min(M[N.monitors_left], 9);
    M[N.monitors_flash_delay] = 0; M[N.monitors_flash_count] = 0x0F; M[N.monitors_flashing] = 0xFF;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
