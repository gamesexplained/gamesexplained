// The things by the road ($1577-$24FB, $EDB0-$EE70): each has a slot, 0 to 9, which for 2 to 7 is
// also its sprite. A start routine takes the slot in x and the record of the course's object stream
// at stream_ptr; an update routine takes it in y, every frame. An object comes nearer by its
// progress, 0 to $78, which picks its line on the screen and its shape.
(function (root) {
'use strict';
const N = root.BuggyNames;
root.BuggyGroups.objects = function (P) {
  const M = P.M;
  const X = N.race_sprite_x, Y = N.race_sprite_y, SHAPE = N.race_sprite_shape, COLOUR = N.race_sprite_colour, TYPE = N.slot_object_type;
  const set = (a, slot) => { M[a] |= M[N.slot_set_masks + slot]; };
  const clear = (a, slot) => { M[a] &= M[N.slot_clear_masks + slot]; };
  const on = (a, slot) => (M[a] & M[N.slot_set_masks + slot]) !== 0;
  const record = n => M[P.word(N.stream_ptr_lo) + n & 0xFFFF];
  const line = x => M[N.perspective_lines + x];

  // --- the frame: the start banner while it is up, then the objects
  P.roadside_objects_frame = () => {
    if (M[N.start_banner_timer]) {
      if (!M[N.moving_frames]) return;
      for (let i = 0; i < 6; i++) M[N.panel_sprite_y + i]++;
      for (let i = 4; i < 8; i++) M[Y + i]++;
      if (M[N.panel_sprite_y] & 1) {
        M[N.panel_sprite_x]--; M[N.panel_sprite_x_6]++;
        M[X + 4]--; M[X + 5]++; M[X + 6]--; M[X + 7]++;
      }
      if (P.dec(N.start_banner_timer)) { P.draw_start_ground(); return; }
      M.fill(0, N.panel_sprite_y, N.panel_sprite_y + 6);
      M.fill(0, Y + 4, Y + 8);
      M[N.count_14C4] = 1;
      P.draw_start_ground();
      M[N.lower_split_line] = 0x97;
      return;
    }
    if (M[N.objects_off]) return;
    for (;;) {                                     // every record whose distance has come
      M[N.stream_ptr_hi] = M[N.object_stream_hi]; M[N.stream_ptr_lo] = M[N.object_stream_lo];
      if (record(0) !== M[N.distance_lo]) break;
      P.call_object_routine(N.object_start_routines, record(1), record(2) & 15);
      const p = M[N.object_stream_lo] + 3;
      M[N.object_stream_lo] = p;
      if (p > 255) M[N.object_stream_hi]++;
    }
    for (let y = 2; y < 10; y++) P.call_object_routine(N.object_update_routines, M[TYPE + y], y);
  };
  // the tables hold each type's routine by its address; P.OBJECTS turns that into the port's
  P.OBJECTS = {
    0x179D: 'object_none', 0x179E: 'start_palm_small', 0x17AB: 'object_start_17AB', 0x17B8: 'start_post_tall', 0x17D7: 'start_type_11',
    0x17E4: 'start_water_flag_south', 0x17EA: 'start_bridge_rails', 0x17F0: 'start_football', 0x1802: 'start_tree_white', 0x1818: 'start_tree_wide',
    0x1820: 'start_bush', 0x183D: 'start_boulder', 0x1853: 'start_type_0B', 0x1860: 'start_tree_green', 0x186D: 'start_brick_wall', 0x188C: 'start_post', 0x1896: 'start_stones',
    0x18B5: 'start_palm_tall', 0x18E7: 'start_flag_change', 0x1905: 'update_left_object', 0x199D: 'update_object_grow', 0x1A6E: 'start_type_08',
    0x1A7B: 'object_start_1A7B', 0x1A88: 'start_flag_blue', 0x1A90: 'start_flag_purple', 0x1A98: 'start_flag_red', 0x1AA0: 'start_flag_cyan',
    0x1AA8: 'start_flag_yellow', 0x1AE9: 'update_flag', 0x1C11: 'update_obstacle', 0x1CEC: 'update_ball', 0x1DCD: 'start_gate', 0x1E40: 'update_gate',
    0x2386: 'start_bridge', 0x23A9: 'start_water', 0x23C7: 'start_kerb_ramp', 0x23DF: 'start_wall_ahead', 0x23FD: 'start_log_ahead',
    0x241B: 'update_tunnel_entrance', 0x2445: 'update_tunnel_exit', 0x248F: 'update_kerb_ramp', 0x24CC: 'update_wall_ahead', 0xB451: 'update_flag_change',
    0xBA20: 'update_type_1B', 0xEDB0: 'update_log_ahead', 0xEDE0: 'start_type_1B', 0xF028: 'start_checkpoint', 0xF0B3: 'update_checkpoint',
    0xF534: 'start_tunnel_lit', 0xF53C: 'start_tunnel_entrance', 0xF55D: 'start_tunnel_exit', 0xF576: 'update_water', 0xF628: 'start_double_bridge',
    0xF641: 'start_double_bridge_end', 0xF656: 'update_double_bridge',
  };
  P.call_object_routine = (table, type, slot) => {
    const at = P.word(table + (2 * type & 255)), name = P.OBJECTS[at];
    P.setWord(N.call_ptr_lo, at);
    if (!name) throw new Error('no object routine at $' + at.toString(16));
    P[name](slot);
  };
  P.object_none = () => {};

  // --- starting one
  const look = (x, shape, colour) => { M[SHAPE + x] = shape; M[COLOUR + x] = colour; };
  const place = x => {
    M[N.slot_lane + x] = record(2) >> 4;
    M[TYPE + x] = record(1);
    M[Y + x] = line(0);
    M[N.slot_progress + x] = 0;
  };
  P.place_new_object = x => {
    place(x);
    clear(N.lower_expand_y, x); clear(N.lower_expand_x, x);
    M[N.lower_x_high] = 0;
  };
  P.place_new_object_wide = x => { place(x); M[N.lower_x_high] = 0; };
  P.start_palm_small = x => { look(x, 0x27, 6); P.place_new_object(x); };
  const tall = x => { set(N.lower_expand_y, x); clear(N.lower_expand_x, x); P.place_new_object_wide(x); };
  P.object_start_17AB = x => { look(x, 0x2B, 0x0D); tall(x); };
  P.start_post_tall = x => { look(x, 0x5D, 0x0B); tall(x); };
  P.start_type_11 = x => { look(x, 0x61, 7); P.place_new_object(x); };
  P.start_water_flag_south = () => { M[N.water_colour_on] = 1; };
  P.start_bridge_rails = () => { M[N.bridge_rails_on] = 1; };
  P.start_football = x => { look(x, 0x66, 7); M[N.ball_kicked] = 0; P.place_new_object(x); };
  P.start_tree_white = x => {
    look(x, 0x27, 9);
    P.io.vicWrite(0x1C, P.io.vicRead(0x1C) & M[N.slot_clear_masks + x]);
    P.place_new_object(x);
  };
  const leafy = () => (M[N.course] === 4 || M[N.course] === 1 ? 5 : 0x0D);
  P.start_tree_wide = x => { look(x, 0x2B, leafy()); P.place_new_object(x); };
  P.start_bush = x => { look(x, 0x4B, leafy()); P.place_new_object(x); };
  P.start_boulder = x => { look(x, 0x47, 0x0C); set(N.lower_expand_x, x); P.place_new_object(x); };
  const wide = x => { set(N.lower_expand_x, x); clear(N.lower_expand_y, x); P.place_new_object_wide(x); };
  P.start_type_0B = x => { look(x, 0x4F, 8); wide(x); };
  P.start_tree_green = x => { look(x, 0x27, 5); P.place_new_object(x); };
  P.start_brick_wall = x => { look(x, 0x53, 0x0A); wide(x); };
  const small = x => { clear(N.lower_expand_x, x); clear(N.lower_expand_y, x); P.place_new_object_wide(x); };
  P.start_post = x => { look(x, 0x5D, 8); small(x); };
  P.start_stones = x => { look(x, 0x59, 0x0C); small(x); };
  P.start_palm_tall = x => { look(x, 0x2B, 6); P.place_new_object(x); };
  P.start_flag_change = x => {
    M[TYPE + x] = record(1);
    M[N.flag_order_off] = 0xFF;
    P.play_tune(2);
    M[N.flag_change_timer_lo] = 0; M[N.flag_change_timer_hi] = 2;
  };
  P.start_type_08 = x => { look(x, 0x3F, 1); P.place_new_object(x); };
  P.object_start_1A7B = x => { look(x, 0x43, 7); P.place_new_object(x); };
  const flag = (x, colour) => { look(x, 0x2F, colour); P.place_new_object(x); };
  P.start_flag_blue = x => flag(x, 6);
  P.start_flag_purple = x => flag(x, 4);
  P.start_flag_red = x => flag(x, 2);
  P.start_flag_cyan = x => flag(x, 3);
  P.start_flag_yellow = x => flag(x, 7);

  // --- the roadside: trees, bushes, boulders. A touch counts toward a crash
  const gone = y => { M[Y + y] = M[X + y] = M[TYPE + y] = 0; };
  const grown = (y, x) => {                        // the next shape, at every sixteenth step
    M[N.slot_progress + y] = x;
    if (x && !(x & 15) && x < 0x80) M[SHAPE + y]++;
  };
  const come = (y, box, off, near) => {
    if (P.test_hit_buggy(y, 0x20, box)) M[N.crash_count]++;
    let x = M[N.slot_progress + y];
    P.place_object_sideways(y, x);
    if (!M[TYPE + y]) return off(y);
    if (M[N.moving_frames]) {
      x += 2;
      if (x === 0x78) return off(y);
      grown(y, x);
      if (x === 0x40) M[SHAPE + y] -= 4;           // from here on, a small shape stretched
    }
    if (x >= 0x40) near(y);
  };
  P.update_left_object = y => {
    M[N.slot_saved_y] = y;
    M[Y + y] = line(M[N.slot_progress + y]) - 8;
    come(y, 0x20, gone, q => { M[Y + q] -= 0x15; set(N.lower_expand_y, q); });
  };
  P.update_object_grow = y => {
    M[N.slot_saved_y] = y;
    M[Y + y] = line(M[N.slot_progress + y]) - 8;
    come(y, M[TYPE + y] === 0x20 ? 0x28 : 0x40, q => {
      gone(q);
      P.io.vicWrite(0x1C, P.io.vicRead(0x1C) | M[N.slot_set_masks + q]);
    }, q => {
      M[Y + q] -= 0x15;
      const left = M[X + q] - 8;
      M[X + q] = left;
      if (left < 0) clear(N.lower_x_high, q);
      set(N.lower_expand_y, q); set(N.lower_expand_x, q);
    });
  };

  // --- the flags
  const beside = (y, right) => {                   // the buggy from 32 pixels left of it to right
    const d = (M[X] - M[X + y] & 255) + 0x20;
    return d > 255 || d < right;
  };
  P.update_flag = y => {
    M[N.slot_saved_y] = y;
    let x = M[N.slot_progress + y];
    M[Y + y] = line(x) - 8;
    P.place_object_sideways(y, x);
    const off = () => { gone(y); M[N.gate_score_delay] = 0; };
    if (!M[TYPE + y]) return off();
    if (M[N.moving_frames]) {
      const at = M[Y + y];
      if (((M[N.kerb_ride_state] && at >= M[Y + 1]) || at >= 0xD0) && beside(y, 0x28) && !M[N.gate_score_delay]) {
        M[N.score_tens_to_add] = M[N.gate_score_delay] = 3;
        if (M[N.current_tune] !== 3) {
          P.play_tune(6);
          if (!M[N.flag_order_off] && M[N.flag_order + M[N.flags_taken]] !== M[TYPE + y]) return off();
        }
        M[N.flag_taken_pending]++;
        return off();
      }
      x += 2;
      if (x === 0x78) return off();
      grown(y, x);
    }
    if (x >= 0x60) { M[Y + y] -= 0x15; set(N.lower_expand_y, y); }
  };
  P.cycle_flag_shapes = () => {
    if (P.inc(N.flutter_timer) !== 8) return;
    M[N.flutter_timer] = 0;
    for (let x = 2; x < 8; x++) {
      const s = M[SHAPE + x];
      if (s >= 0x2F && s < 0x3F) M[SHAPE + x] = s < 0x37 ? s + 8 : s - 8;
      if (M[TYPE + x] === 0x1A) M[COLOUR + x + 1] = M[COLOUR + x] = M[COLOUR + x] + 1;
    }
  };

  // --- what stands on the road: walls and posts to crash into, stones, logs
  const upright = (y, x) => { if (M[TYPE + y] === 0x23 || M[TYPE + y] === 0x22) M[Y + y] = line(x) - 0x1C; };
  P.update_obstacle = y => {
    M[N.slot_saved_y] = y;
    let x = M[N.slot_progress + y];
    M[Y + y] = line(x) - 8;
    P.place_object_sideways(y, x);
    if (!M[TYPE + y]) return gone(y);
    if (!M[N.moving_frames]) return upright(y, x);
    if (P.test_hit_buggy(y, 0x20, 0x30)) {
      const type = M[TYPE + y];
      if (type === 0x0B) { if (!M[N.crash_count] && !M[N.jump_stage]) M[N.jump_stage]++; }
      else if (type === 0x0F || type === 0x1F) {
        if (!M[N.two_wheels] && !M[N.jump_stage]) { M[N.two_wheels]++; M[N.two_wheels_side] = M[N.sprite_collisions] & 1; }
      } else if (!M[N.crash_count]) M[N.crash_count]++;
    }
    upright(y, x);
    x += 2;
    if (x === 0x78) return gone(y);
    M[N.slot_progress + y] = x;
    if (M[TYPE + y] === 0x0C ? x === 0x10 || x === 0x28 || x === 0x40 || x === 0x58 || x === 0x70 : x === 0x20 || x === 0x40 || x === 0x60) M[SHAPE + y]++;
  };
  P.update_ball = y => {
    M[N.slot_saved_y] = y;
    let x = M[N.slot_progress + y];
    const off = () => { gone(y); M[N.ball_kicked] = 0; };
    if (M[TYPE + y] !== 0x11 && M[N.ball_kicked]) {   // away up the road
      M[Y + y] -= 4;
      if (M[Y + y] < 0x80) return off();
      if ((M[Y + y] & 15) >= 12 && M[SHAPE + y] !== 0x66) M[SHAPE + y]--;
      return;
    }
    M[Y + y] = line(x) - 8;
    P.place_object_sideways(y, x);
    if (!M[TYPE + y]) return off();
    if (!M[N.moving_frames]) return;
    if (P.test_hit_buggy(y, 0x20, 0x30)) {
      if (M[TYPE + y] !== 0x11) {
        if (M[N.current_tune] !== 3) P.play_effect(5);
        M[N.score_hundreds_to_add] = 0x14;
        M[N.ball_kicked]++;
        return;
      }
      if (!M[N.crash_count]) M[N.crash_count]++;
    }
    if (!on(N.lower_x_high, y) && M[X + y] < 0x10) return off();
    x += 2;
    if (x === 0x78) return off();
    M[N.slot_progress + y] = x;
    if (x === 0x20 || x === 0x40 || x === 0x50 || (x === 0x60 && M[TYPE + y] !== 0x12)) M[SHAPE + y]++;
  };

  // --- the gates, two sprites side by side
  P.start_gate = x => {
    M[N.slot_lane + x] = record(2) >> 4;
    const type = M[TYPE + x] = record(1);
    M[Y + x] = M[Y + x + 1] = line(0);
    M[COLOUR + x] = M[COLOUR + x + 1] = type === 0x18 ? 6 : type === 0x19 ? 7 : 2;
    M[SHAPE + x] = 0x6B; M[SHAPE + x + 1] = 0x6C;
    M[N.slot_progress + x] = 0;
    clear(N.lower_expand_y, x); clear(N.lower_expand_y, x + 1);
    clear(N.lower_expand_x, x); clear(N.lower_expand_x, x + 1);
    M[N.lower_x_high] = 0;
  };
  P.update_gate = y => {
    M[N.slot_saved_y] = y;
    let x = M[N.slot_progress + y];
    P.place_object_sideways(y, x);
    const off = () => {
      M[Y + y] = M[Y + y + 1] = M[X + y] = M[X + y + 1] = 0;
      M[TYPE + y] = M[N.gate_score_delay] = 0;
    };
    if (!M[TYPE + y]) return off();
    if (M[N.moving_frames]) {
      if (M[Y + y] >= 0xC0 && !on(N.lower_x_high, y) && beside(y, 0x68)) {
        if (M[N.gate_score_delay]) M[N.gate_score_delay]--;
        else {
          if (M[N.sprite_collisions] & 3 && M[N.shown_speed] >= 0x1E) M[N.target_speed] = M[N.shown_speed] - 0x0A;   // a post touched
          const quiet = M[N.current_tune] === 3, type = M[TYPE + y];
          if (type === 0x1A) {
            if (!quiet) P.play_tune(8);
            M[N.time_gates_pending]++;
            M[N.gate_score_delay] = 0x20;
          } else {
            if (!quiet) P.play_tune(7);
            M[N.score_tens_to_add] = M[N.gate_score_delay] = type === 0x19 ? 0x0A : type === 0x18 ? 0x19 : 0x32;
          }
        }
      }
      x += 2;
      if (x === 0x78) return off();
    }
    M[N.slot_progress + y] = x;
    M[Y + y] = M[Y + y + 1] = line(x) - (x >= 0x40 ? 0x1C : 8);
    const left = M[X + y] + 0x0C;
    M[X + y] = left;
    if (left > 255) set(N.lower_x_high, y);
    const right = (left & 255) + (x >= 0x40 ? 0x30 : 0x18);
    M[X + y + 1] = right;
    if (right > 255) set(N.lower_x_high, y + 1);
    else if (!on(N.lower_x_high, y)) clear(N.lower_x_high, y + 1);
    if (on(N.lower_x_high, y)) set(N.lower_x_high, y + 1);
    if (!M[N.moving_frames]) return;
    if (x === 0x40) {
      banner(y, 0x40);
      set(N.lower_expand_x, y); set(N.lower_expand_x, y + 1);
      set(N.lower_expand_y, y); set(N.lower_expand_y, y + 1);
    } else if (BANNERS[x]) P['gate_shapes_' + x.toString(16)](y);
  };
  // the banner's two halves at each step, for 250, 100, TIME and 500
  const BANNERS = {
    0x10: [[0x6D, 0x6C], [0x6D, 0x6C], [0x6D, 0x6C], [0x6D, 0x6C]],
    0x20: [[0x79, 0x6F], [0xC0, 0x6F], [0xC6, 0xC7], [0x6E, 0x6F]],
    0x30: [[0x7A, 0x71], [0xC1, 0x71], [0xC8, 0xC9], [0x70, 0x71]],
    0x40: [[0x7B, 0x6C], [0xC2, 0x6C], [0xCA, 0xCB], [0x72, 0x6C]],
    0x50: [[0x7C, 0x74], [0xC3, 0x74], [0xCC, 0xCD], [0x73, 0x74]],
    0x60: [[0x7D, 0x76], [0xC4, 0x76], [0xCE, 0xCF], [0x75, 0x76]],
    0x70: [[0x7E, 0x7F], [0xC5, 0x78], [0x0E, 0x0F], [0x77, 0x78]],
  };
  const banner = (y, step) => {
    const k = M[TYPE + y] - 0x18, pair = BANNERS[step][k >= 0 && k < 3 ? k : 3];
    M[SHAPE + y] = pair[0]; M[SHAPE + y + 1] = pair[1];
  };
  P.gate_shapes_10 = y => banner(y, 0x10);
  P.gate_shapes_20 = y => banner(y, 0x20);
  P.gate_shapes_30 = y => banner(y, 0x30);
  P.gate_shapes_50 = y => banner(y, 0x50);
  P.gate_shapes_60 = y => banner(y, 0x60);
  P.gate_shapes_70 = y => banner(y, 0x70);

  // --- across the road, by the lane: X from the road's own lines in the object's row, a point for
  // every two pixels. A line left of the picture's middle (its top bit clear) whose doubled X is
  // small has come round past 255
  const high = (y, yes) => (yes ? set : clear)(N.lower_x_high, y);
  P.place_object_sideways = (y, x) => {
    const row = M[N.slot_screen_row + y] = line(x) - 0xA4;
    const lane = 2 * M[N.slot_lane + y] & 255;
    M[N.call_ptr_lo] = M[N.lane_routines + lane]; M[N.call_ptr_hi] = M[N.lane_routines + 1 + lane];
    P[LANES[M[N.slot_lane + y]]](y, row);
  };
  const LANES = ['lane_left_edge', 'lane_line_2', 'lane_line_3', 'lane_right_edge', 'lane_between_1_2', 'lane_between_2_4', 'lane_between_1_3'];
  const EDGE = N.road_left_edge_x, TWO = N.road_line_2_x, THREE = N.road_line_3_x, RIGHT = N.road_right_edge_x;
  P.lane_left_edge = (y, row) => {
    const e = M[EDGE + row];
    M[X + y] = 2 * e - 0x36;
    high(y, e < 0x80 && M[X + y] < 0x70);
  };
  P.lane_line_2 = (y, row) => {
    const e = M[TWO + row];
    M[X + y] = 2 * e - 0x2E;
    high(y, e < 0x80 && M[X + y] < 0x70);
    if (!on(N.lower_x_high, y) && M[X + y] < 0x10 && M[Y + y] >= 0xD0) M[TYPE + y] = 0;
  };
  P.lane_line_3 = (y, row) => {
    const e = M[THREE + row];
    M[X + y] = 2 * e - 0x4C;
    high(y, e < 0x80 && M[X + y] < 0x88);
    if (on(N.lower_x_high, y) && M[X + y] >= 0x50) M[TYPE + y] = 0;
  };
  P.lane_right_edge = (y, row) => {
    const e = M[RIGHT + row], stays = M[TYPE + y] === 0x1D;
    M[X + y] = 2 * e - 0x4C;
    if (M[X + y] >= 0xD8 && stays && !on(N.lower_x_high, y)) M[X + y] = 0;
    high(y, e < 0x80 && M[X + y] < 0x70);
    if (!on(N.lower_x_high, y) && !stays && M[X + y] < 0x10) M[TYPE + y] = 0;
  };
  P.lane_between_1_2 = (y, row) => {
    const s = M[N.slot_saved_y] = M[EDGE + row] + M[TWO + row];
    M[X + y] = s - 0x30;
    high(y, (s & 255) >= 0x30 && (s & 255) < 0x80 && M[EDGE + row] < 0x80);
  };
  P.lane_between_2_4 = (y, row) => {
    M[N.slot_saved_y] = M[TWO + row] - M[RIGHT + row];
    M[X + y] = M[TWO + row] + M[RIGHT + row] - 0x3A;
    high(y, M[TWO + row] < 0x80 && M[X + y] < 0x70);
    if (!on(N.lower_x_high, y) && M[X + y] < 0x10) M[TYPE + y] = 0;
  };
  P.lane_between_1_3 = (y, row) => {
    M[N.slot_saved_y] = M[THREE + row] - M[EDGE + row];
    M[X + y] = M[THREE + row] + M[EDGE + row] - 0x41;
    high(y, M[THREE + row] < 0x80 && M[X + y] < 0x70);
    if (on(N.lower_x_high, y) && M[X + y] >= 0x50) M[Y + y] = M[TYPE + y] = 0;
  };

  // --- what the road itself does: water, bridges, ramps, walls and tunnels, in slots 8 and 9, whose
  // stages the main program draws
  P.start_bridge = () => {
    M[N.water_count] = M[N.water_step_index] = M[N.water_far_row] = M[N.water_near_row] = M[N.water_rows_total] = 0;
    M[N.water_kind] = 0x55; M[N.water_row] = 0xFF;
    M[N.slot8_type] = record(1);
  };
  P.start_water = () => {
    M[N.water_count] = M[N.water_step_index] = 0;
    M[N.water_kind] = M[N.water_row] = M[N.water_colour_on] = M[N.bridge_rails_on] = 0xFF;
    M[N.slot8_type] = record(1);
  };
  P.start_kerb_ramp = () => {
    M[N.kerb_ramp_steps] = M[N.ramp_height] = M[N.byte_23DE] = 0;
    M[N.structure_flag] = 1;
    M[N.slot8_type] = record(1);
  };
  P.start_wall_ahead = () => {
    M[N.wall_steps] = M[N.wall_stage_timer] = M[N.byte_24FD] = 0;
    M[N.horizon_fine_scroll] = M[N.structure_flag] = 0x10;
    M[N.horizon_still]++;
    M[N.slot8_type] = record(1);
  };
  P.start_log_ahead = () => {
    M[N.log_steps] = M[N.log_stage] = M[N.byte_24FD] = 0;
    M[N.horizon_fine_scroll] = M[N.structure_flag] = 0x10;
    M[N.horizon_still]++;
    M[N.slot9_type] = record(1);
  };
  P.update_tunnel_entrance = () => {
    if (!M[N.moving_frames] || M[N.buggy_stopped]) return;
    M[N.tunnel_in_count] += 2;
    const n = M[N.tunnel_in_count];
    if (n === 0xFE) M[N.slot8_type] = 0;
    else if (n < 0x52 && !(n & 7)) M[N.tunnel_in_steps]++;
  };
  P.update_tunnel_exit = () => {
    if (!M[N.moving_frames] || M[N.buggy_stopped]) return;
    M[N.tunnel_out_count] += 2;
    const n = M[N.tunnel_out_count];
    if (n === 0xFE) M[N.slot9_type] = 0;
    else if (n && n <= 0x50 && !(n & 7)) M[N.tunnel_out_steps]++;
  };
  P.update_kerb_ramp = () => {
    if (!M[N.moving_frames]) return;
    if (M[N.ramp_height] & 0x80) {
      M[N.slot8_type] = M[N.byte_23DE] = 0;
      if (!M[N.kerb_ride_state]) return;
      M[N.kerb_ride_state]++;
      M[N.kerb_fall_speed] = 1;
      P.show_wrecked_buggy();
      return;
    }
    M[N.kerb_ramp_steps] += 2;
    if (M[N.kerb_ramp_steps] !== 0x0A) return;
    M[N.ramp_height]++; M[N.byte_23DE]++;
    M[N.kerb_ramp_steps] = 0;
  };
  P.update_wall_ahead = () => {
    if (!M[N.moving_frames]) return;
    if (M[N.wall_stage_timer] & 0x80) { M[N.slot8_type] = M[N.horizon_still] = M[N.byte_24FD] = 0; return; }
    M[N.wall_steps] += 2;
    if (M[N.wall_steps] !== 6) return;
    M[N.wall_stage_timer]++; M[N.byte_24FD]++;
    M[N.wall_steps] = 0;
  };
  P.update_log_ahead = () => {
    if (!M[N.moving_frames]) return;
    if (M[N.log_stage] & 0x80) { M[N.slot9_type] = M[N.horizon_still] = M[N.byte_24FD] = 0; return; }
    M[N.log_steps] += 2;
    if (M[N.log_steps] !== 6) return;
    M[N.log_stage]++; M[N.byte_24FD]++;
    M[N.log_steps] = 0;
  };
  P.object_end_marker = () => { M[N.structure_flag] = 0; };
  P.OBJECTS[0x9800] = 'object_end_marker';

  const enterTunnel = lit => {
    M[N.tunnel_lit] = lit;
    M[N.tunnel_in_stage] = 8;
    M[N.tunnel_in_count] = M[N.tunnel_in_steps] = 0;
    M[N.horizon_fine_scroll] = 0x10;
    P.init_tunnel_tables();
    M[N.slot8_type] = record(1);
  };
  P.start_tunnel_lit = () => enterTunnel(1);
  P.start_tunnel_entrance = () => enterTunnel(0);
  P.start_tunnel_exit = () => {
    M[N.tunnel_out_stage] = 8;
    M[N.tunnel_out_count] = M[N.tunnel_out_steps] = 0;
    M[N.horizon_fine_scroll] = 0x10;
    M[N.slot8_type] = record(1);
  };

  // Water and the double bridge come on the same way: at each count in water_step_counts the main
  // program is given some more of the road's rows to draw
  const waters = (count, index, rows, total, kind, end) => {
    if (!M[N.moving_frames]) return;
    if (M[count] < 0x3E) {
      M[count]++;
      const i = M[index];
      if (M[count] !== M[N.water_step_counts + i]) return;
      M[rows] += M[N.water_step_rows + i];
      M[total] += M[rows];
      M[index]++;
      return;
    }
    if (M[kind] !== 0xFF) return;
    if (P.inc(count) === 0x50) end();
  };
  P.update_water = () => waters(N.water_count, N.water_step_index, N.water_rows_to_add, N.water_rows_total, N.water_kind, () => {
    M[N.slot8_type] = M[N.water_kind] = M[N.water_far_row] = M[N.water_near_row] = M[N.water_count] = 0;
  });
  P.start_double_bridge = () => {
    M[N.bridges_count] = M[N.bridges_step_index] = M[N.bridges_rows_total] = M[N.bridges_far_row] = M[N.bridges_near_row] = 0;
    M[N.bridges_kind] = 0x55;
    M[N.slot8_type] = record(1);
  };
  P.start_double_bridge_end = () => {
    M[N.bridges_count] = M[N.bridges_step_index] = 0;
    M[N.bridges_kind] = 0xFF;
    M[N.slot8_type] = record(1);
  };
  P.update_double_bridge = () => waters(N.bridges_count, N.bridges_step_index, N.bridges_rows, N.bridges_rows_total, N.bridges_kind, () => {
    M[N.slot8_type] = M[N.bridges_kind] = M[N.bridges_count] = M[N.bridges_far_row] = M[N.bridges_near_row] = 0;
  });

  // --- the checkpoint: a beam over the road, two posts in slots 2 and 3, the beam in the upper
  // sprites and the sprites above the posts
  P.fill_sprite_column = v => { for (let i = 0x3C; i >= 0; i -= 3) M[N.shapes_start_banner + i] = v; };
  P.start_checkpoint = x => {
    M[N.beam_state_1] = M[N.beam_state_2] = M[N.byte_033B] = M[N.lower_expand_x] = M[N.upper_x_high] = M[N.lower_x_high] = 0;
    M[N.lower_expand_y] = M[N.beam_lift] = M[N.upper_expand_y] = 0;
    M[N.upper_expand_x] = 0x3F;
    M[N.slot_progress + x] = M[N.slot_progress + x + 1] = 0x18;
    for (let i = 0; i < 6; i++) {
      M[COLOUR + 2 + i] = 0x0C; M[SHAPE + 2 + i] = 0x20; M[Y + 2 + i] = M[0x9154];
      M[N.panel_sprite_y + i] = M[0x9154] - 0x15;
      M[N.panel_sprite_shape + i] = 0x6A; M[N.panel_sprite_colour + i] = 7;
    }
    M[N.upper_sprites_frames] = 1;
    M[N.slot2_type] = record(1);
    M[N.lower_split_line] = 0x9E;
    M[N.slot_lane + x + 1] = 2; M[N.slot_lane + x] = 3;
    M.fill(0, 0x5A80, 0x5AA1); M.fill(0xAA, 0x5AA1, 0x5AC0);
    M[N.beam_count] = 0x1E;
    P.fill_sprite_column(0xC0);
  };
  P.update_checkpoint = () => {
    const upper = N.upper_x_high, bit = i => M[N.slot_set_masks + i];
    if (M[N.beam_lift] === 0x15) M[N.lower_expand_y] = 0xFC;
    let h = line(M[N.slot_progress + 2]) - M[N.beam_lift];
    M[Y + 2] = M[Y + 3] = h;
    h -= M[N.beam_state_1]; M[Y + 4] = M[Y + 5] = h;
    h -= M[N.beam_state_2] + 0x14; M[Y + 6] = M[Y + 7] = h;
    for (let i = 0; i < 6; i++) M[N.panel_sprite_y + i] = h - 0x15;
    M[upper] = 0;
    P.place_object_sideways(2, M[N.slot_progress + 2]);
    P.place_object_sideways(3, M[N.slot_progress + 3]);
    M[N.slot2_type] = 0x1D;
    const p = N.panel_sprite_x, left = M[X + 2], right = M[X + 3];
    M[X + 4] = M[X + 6] = left;
    M[p] = M[p + 2] = M[p + 3] = M[p + 4] = M[p + 5] = left;
    if (on(N.lower_x_high, 3)) M[upper] |= bit(1);
    M[X + 5] = M[X + 7] = right;
    M[p + 1] = right - 0x2E;
    if (right < 0x2E) M[upper] &= M[N.slot_clear_masks + 1];
    if ((M[p + 1] - M[p] & 255) >= 0x30) {         // room between the beam's ends for more of it
      M[p + 2] = M[p] + 0x30; M[p + 3] = M[p + 1] - 0x30;
      if (M[p + 3] < 0x50) M[upper] |= bit(3);
      const d = M[p + 3] - M[p + 2];
      if (!(d < 0 && d & 0x80) && (d & 255) >= 0x30) {
        M[p + 4] = M[p + 2] + 0x30;
        if (M[p + 4] < 0x50) M[upper] |= bit(4);
      }
    }
    if (on(N.lower_x_high, 2)) M[N.lower_x_high] |= bit(4) | bit(6);
    if (on(N.lower_x_high, 3)) { M[N.lower_x_high] |= bit(5) | bit(7); M[upper] |= bit(7); }
    if (!M[N.moving_frames]) return;
    const x = M[N.slot_progress + 2] + 2 & 255;
    if (!(x & 1)) {
      if (M[N.beam_state_1] !== 0x15) M[N.beam_state_1]++;
      else {
        M[N.beam_lift] = 0x15;
        if (M[N.lower_expand_y] === 0xFC) M[N.beam_state_2]++; else M[N.beam_state_1] = 0;
      }
    }
    if (!(x & 7)) {
      const at = 0x5A80 + M[N.beam_count];
      M[at] = M[at + 1] = M[at + 2] = 0xAA;
      M[N.beam_count] -= 3;
    }
    if (x === 0x28) P.fill_sprite_column(0xE0);
    if (x === 0x50) P.fill_sprite_column(0xE4);
    if (x !== 0x6A) { M[N.slot_progress + 2] = M[N.slot_progress + 3] = x; return; }
    // under it: the next leg
    M[N.slot2_type] = 0;
    M.fill(0, Y + 2, Y + 8);
    M[N.upper_sprites_on] = 0;
    P.play_tune(1);
    if (M[N.leg_index] !== 8) P.add_leg_time();
    M[0x44DB]++;
    M[N.leg_index] += 2;
    if (M[N.leg_index] !== 0x0A) P.set_course_streams();
    M[N.bend_now] = M[N.distance_hi] = M[N.distance_lo] = 0;
    M[N.leg_number] = M[0x44DB] - 0x31;
    if (M[0x44DB] !== 0x36) { M[N.target_speed] = M[N.shown_speed]; return; }
    M[0x44DB] = M[N.objects_off] = 0x35;
    M[N.goal_message_state]++;
    M[N.time_left] = 0;
  };

  P.test_hit_buggy = (y, left, width) => {
    M[N.hit_box_left] = left; M[N.hit_box_width] = width;
    if (M[Y + y] < 0xD0 || M[Y] < 0xD0 || M[N.crash_count] || on(N.lower_x_high, y)) return false;
    const d = (M[X] - M[X + y] & 255) + left;
    return d > 255 || d < width;
  };

  // --- type $1B, another vehicle: one sprite, shape $FF, whose picture is copied into it. It keeps
  // its own distance by the buggy's speed and weaves across the road; a wall, a ramp, water or a
  // tunnel ahead of it hides it
  const V = { state: N.type1B_state, frame: 0xBE01, lean: 0xBE02, side: 0xBE03, pace: 0xBE04, tmp: 0xBE05, way: 0xBE06, wait: 0xBE07, step: 0xBE08, slow: 0xBE09, hide: 0xBE0A, top: 0xBE0B };
  P.start_type_1B = x => {
    M[N.slot_progress + x] = 0x20;
    look(x, 0xFF, 2);
    M[N.slot_lane + x] = record(2) >> 4;
    M[TYPE + x] = record(1);
    for (const a of [N.lower_expand_x, N.lower_expand_y, N.lower_x_high]) clear(a, x);
    M[V.state] = M[V.pace] = M[V.side] = M[V.wait] = M[V.slow] = 1;
    M[V.step] = M[V.hide] = M[N.byte_24FD] = M[N.byte_B9DA] = 0;
  };
  P.shift_sprite_left = y => {
    const v = M[X + y] - 0x0C;
    M[X + y] = v;
    if (v < 0) clear(N.lower_x_high, y);
  };
  P.type1B_gone = y => { M[Y + y] = M[TYPE + y] = M[N.byte_24FD] = M[V.hide] = 0; };
  P.update_type_1B = y => {
    M[N.byte_2135] = y;
    const x = M[N.slot_progress + y];
    P.place_object_sideways(y, x);
    if (!on(N.lower_x_high, y) && M[X + y] < 0x20) return P.type1B_gone(y);
    M[V.lean] = !M[N.bend_now] ? 1 : M[N.bend_now] & 0x80 ? 2 : 0;
    if (!M[TYPE + y]) return P.type1B_gone(y);
    M[SHAPE + y] = 0xFF;
    M[Y + y] = line(x) - 4;
    if (M[N.byte_23DE]) { M[N.byte_24FD] = M[N.byte_23DE]; return P.type1B_rise(y, x); }
    if (M[N.byte_24FD]) return P.type1B_rise(y, x);
    if (M[N.water_count] || M[N.tunnel_in_stage]) return ahead(y, x);
    return P.type1B_drive(y, x);
  };
  // a ramp, a wall or a log ahead, in steps of eight lines
  P.type1B_rise = (y, x) => {
    const lane = M[N.slot_lane + y], top = 8 * M[N.byte_24FD];
    if (M[V.hide]) {
      M[N.slot_progress + y] = x + 3;
      if (M[N.slot_progress + y] >= 0x78) return P.type1B_gone(y);
      M[V.top] = top;
      return M[V.top] >= 0x48 ? P.type1B_gone(y) : hiding(y, x);
    }
    M[V.top] = top;
    if ((line(x) - 0xA0 & 255) >= M[V.top]) return reach(y, x);
    if (M[N.byte_23DE]) return lane === 1 || lane === 5 ? hide(y, x) : P.type1B_drive(y, x);
    return lane === 0 || lane === 6 ? hide(y, x) : reach(y, x);
  };
  const ahead = (y, x) => {                        // water or a tunnel
    if (M[V.hide]) return hiding(y, x);
    if (M[N.slot_lane + y] === 4) {
      const side = M[V.side];
      const clear_of_it = side < 0x80 ? side < 0x18 : side >= (M[N.water_count] ? 0xD0 : 0xE8);
      return clear_of_it ? P.type1B_drive(y, x) : hide(y, x);
    }
    const stage = M[N.tunnel_in_stage];
    if (stage) {
      if (stage === 0x48) return P.type1B_gone(y);
      M[V.top] = stage;
      return reach(y, x);
    }
    return (line(x) - 0xA0 & 255) >= M[N.water_far_row] ? P.type1B_drive(y, x) : hide(y, x);
  };
  const hide = (y, x) => {
    M[V.hide] = 0x20;
    if (M[N.water_count]) {
      M[COLOUR + y] = 3;
      for (let i = 0; i < 64; i++) M[N.shape_ff_dynamic + i] = M[N.shape_ff_water + i];
    }
    M[V.top] = line(x) - 0x94;
    hiding(y, x);
  };
  const reach = (y, x) => {
    if (M[V.hide]) return hiding(y, x);
    if ((line(x) - 0xA0 & 255) >= M[V.top]) return P.type1B_drive(y, x);
    M[V.hide] = 0x20;
  };
  const hiding = (y, x) => {
    const stage = M[N.tunnel_in_stage];
    if (stage) {
      if (stage === 0x48) return P.type1B_gone(y);
      M[V.top] = stage;
      M[N.slot_progress + y] = x + 1;
    }
    let base = 0x94;
    if (on(N.lower_expand_y, y)) { P.shift_sprite_left(y); base = 0x7F; }
    M[Y + y] = base + M[V.top];
    M[SHAPE + y] = M[N.water_count] ? 0xFF : 0xFE;
    if ((M[V.hide] & 7) === 7) {
      if (on(N.lower_expand_y, y)) {
        M[Y + y] = 0x94 + M[V.top];
        clear(N.lower_expand_x, y); clear(N.lower_expand_y, y);
      } else {
        set(N.lower_expand_x, y); set(N.lower_expand_y, y);
        P.shift_sprite_left(y);
        M[Y + y] = 0x7F + M[V.top];
      }
    }
    if (!P.dec(V.hide)) return P.type1B_gone(y);
    P.type1B_across(y);
  };
  P.type1B_drive = (y, x) => {
    if (!P.dec(V.pace)) {
      const v = M[N.road_speed];
      M[V.pace] = 1;
      if (v < 0x10) { M[V.pace] = v >> 1 | 2; if (--x === 0x1E) return P.type1B_gone(y); }
      else if (v > 0x10) { M[V.pace] = (0x20 - v & 255) >> 1 | 2; if (++x === 0x74) return P.type1B_gone(y); }
    }
    M[N.slot_progress + y] = x;
    if (M[Y + y] >= 0xC0) {
      if (!P.dec(V.wait)) {                        // the next of its six moves
        const i = M[V.step];
        M[V.wait] = M[N.type1B_offsets + i]; M[V.way] = M[N.type1B_offsets + 1 + i];
        M[V.step] = i + 2 === 0x0C ? 0 : i + 2;
      }
      const way = M[V.way], end = way === 2 ? 0x30 : 0xD0;
      if ((way && way !== 2) || M[V.side] === end) M[V.lean] = 1;
      else {
        if (!P.dec(V.slow)) { M[V.slow] = 2; M[V.side] += way ? 2 : -2; }
        M[V.lean] = way;
      }
    }
    P.type1B_across(y);
  };
  P.type1B_across = y => {
    const side = M[V.side];
    if (side < 0x80) {
      const v = M[X + y] + side;
      M[X + y] = v; if (v > 255) set(N.lower_x_high, y);
    } else {
      M[V.tmp] = -side;
      const v = M[X + y] - M[V.tmp];
      M[X + y] = v; if (v < 0) clear(N.lower_x_high, y);
    }
    if (M[V.hide]) return;
    if (M[N.byte_B9DA]) M[N.byte_B9DA]--;
    else if (M[Y] >= 0xD0 && M[Y + y] >= 0xD0) {
      const d = M[V.tmp] = M[X] - M[X + y] & 255;
      if (d + 0x30 > 255 || d < 0x20) {            // it touches the buggy, which turns the other way
        M[N.byte_B9DA] = 0x20;
        if (M[N.stick_direction] === 6) { if (!M[N.crash_count]) M[N.crash_count]++; }
        else { M[N.stick_direction] = M[N.stick_direction] > 6 ? 0 : 0x0C; P.play_effect(3); }
      }
    }
    // the picture: by its lean, its size and which of two frames
    const lean = Math.min(M[V.lean], 2);
    M[0xBDC8] = 0xA5 + lean; M[0xBDD3] = 0xA8 + lean;
    let from = 0x80;
    if (M[Y + y] >= 0xC4) { from = 0; set(N.lower_expand_x, y); P.shift_sprite_left(y); }
    else if (M[Y + y] >= 0xB0) { from = 0x40; clear(N.lower_expand_x, y); }
    if (!P.dec(V.state)) { M[V.state] = 8; M[V.frame] ^= 1; }
    const src = P.word(M[V.frame] ? 0xBDD2 : 0xBDC7) + from;
    for (let i = 0; i < 64; i++) M[N.shape_ff_dynamic + i] = M[src + i];
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
