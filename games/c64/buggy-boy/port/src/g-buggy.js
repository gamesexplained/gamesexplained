// The buggy ($2550-$26C4, $9806-$9A29, $B000-$B37C, $B4A2-$B5A7, $B62E-$BA1F, $EE71): its engine and
// gears, its steering, and what happens to it: a crash, a jump, two wheels, a ramp at the road's
// side, a stop in water. It is sprites 0 and 1, side by side.
(function (root) {
'use strict';
const N = root.BuggyNames;
root.BuggyGroups.buggy = function (P) {
  const M = P.M;
  const X = N.race_sprite_x, Y = N.race_sprite_y, XR = N.buggy_x_right, YR = N.buggy_y_right;
  const shapes = (a, b) => { M[N.race_sprite_shape] = a; M[N.buggy_shape_right] = b; };
  const colours = c => { M[N.race_sprite_colour] = M[N.buggy_colour_right] = c; };
  const picture = from => { for (let i = 0x7F; i >= 0; i--) M[N.shapes_player_buggy + i] = M[from + i]; };
  // the stick in port 2: a bit clear is a way pushed
  const pushed = bit => !(P.io.read(0xDC90) & bit);
  const UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, FIRE = 16;
  const STRAIGHT = 6;

  P.place_player_buggy = () => {
    shapes(0x86, 0x87); M[N.buggy_shape_a1] = M[0x47F8] = 0x86; M[N.buggy_shape_a2] = M[0x47F9] = 0x87;
    M[N.buggy_shape_b1] = 0x94; M[N.buggy_shape_b2] = 0x95;
    M[X] = 0xA0; M[XR] = 0xB8; M[Y] = M[YR] = 0xE0;
    const vic = P.io.vicWrite;
    vic(0x27, 2); vic(0x28, 2); vic(0x25, 0);
    M[N.buggy_frame_toggle] = 0;
    vic(0x26, 1);
    M[N.buggy_anim_timer] = M[N.buggy_anim_rate] = 0x0E;
    vic(0x1C, 0xFF); vic(0x15, 0xFF);
    M[N.upper_enable] = M[N.lower_enable] = 0xFF;
  };

  // --- the engine, by the bottom of the picture: how many frames to the next step, and the step
  P.speed_and_gears = () => {
    if (P.dec(N.engine_step_delay)) return;
    const v = M[N.shown_speed], rolling = M[N.speed_to_road_speed + (v >> 3)];
    if (!M[N.time_left]) { M[N.road_speed] = rolling; M[N.engine_step_delay]++; return; }
    const slower = () => { M[N.engine_step_delay] = 1; M[N.target_speed]--; };
    const high = M[N.gear_high];
    if (!high && v >= 0xA6) return slower();
    M[N.engine_step_delay] = high ? (v >= 0xDE ? 4 : v >= 0xB4 ? 2 : v < 0x5A ? 4 : 1) : v >= 0x6E ? 4 : v >= 0x50 ? 2 : 1;
    M[N.road_speed] = v && v < 8 ? 1 : rolling;
    M[N.buggy_anim_rate] = ((0x20 - M[N.road_speed] & 255) >> 2) + 3;
    if (!M[N.jump_stage]) {
      if (M[N.lights_left]) return;
      if (!M[N.buggy_stopped] && !M[N.crash_count]) {
        if (pushed(FIRE)) P.change_gear(); else M[N.fire_held_gear] = 0;
        if (pushed(UP)) {
          if (M[N.gear_high]) { if (v !== 0xE2) M[N.target_speed]++; }
          else if (v < 0xA5) M[N.target_speed]++;
          else if (v > 0xA5) slower();
          return;
        }
        if (pushed(DOWN)) { if (v) slower(); return; }
      }
    }
    if (pushed(FIRE)) P.change_gear();
  };
  P.change_gear = () => {
    if (M[N.fire_held_gear]) return;
    M[N.fire_held_gear]++;
    if (M[0x44E4] === 0x68) { P.show_gear_hi(); M[N.gear_high] = 1; } else { P.show_gear_lo(); M[N.gear_high] = 0; }
  };
  // the hills go by with the bend and the speed, a pixel each time the count runs out
  P.horizon_scroll_rate = () => {
    M[N.horizon_scroll_speed] = 0;
    const bend = M[N.bend_now];
    if (!bend) return;
    const left = bend & 0x80;
    M[N.horizon_scroll_step] = (left ? -bend : bend) + (M[N.road_speed] >> 2);
    let v = M[N.horizon_scroll_frac] - M[N.horizon_scroll_step];
    M[N.horizon_scroll_frac] = v;
    if (v >= 0) return;
    do { M[N.horizon_scroll_speed] += left ? -1 : 1; v = M[N.horizon_scroll_frac] + 8; M[N.horizon_scroll_frac] = v; } while (v < 256);
  };

  // --- each frame
  P.update_buggy = () => {
    P.crash_sequence();
    P.jump_sequence();
    P.update_kerb_ride();
    P.check_bridge_rail();
    if (M[N.crash_count]) return;
    if (!M[N.buggy_stopped]) return P.steer_buggy();
    if (M[N.buggy_stopped] === 1) {                // it has just stopped
      M[N.jump_stage] = 0;
      if (!M[N.bridges_far_row]) M[N.buggy_place_x] = Math.min(M[X], 0xE7);
      P.place_buggy_on_bridge();
      if (M[N.buggy_lane] === 3) M[N.buggy_place_x] = 0x30;
      P.play_effect(4);
    }
    M[N.road_speed] = M[N.target_speed] = M[N.shown_speed] = 0;
    P.steer_in_water();
    P.reset_speedometer();
    if (M[N.buggy_stopped] === 0xFF) {
      if (M[N.bridges_far_row] || M[N.water_kind]) return P.sink_buggy();
      if (M[N.buggy_place_x] === 0xA0) return P.restart_after_stop();
      M[N.buggy_stopped] = 2;
    }
    const wet = M[N.bridges_far_row] || M[N.water_kind];
    if (wet) {
      if (M[N.jump_stage]) return;
      if (M[N.stop_stage] === 4) return P.sink_buggy();
      if (M[N.two_wheels]) { M[Y] = 0xE0; P.show_wrecked_buggy(); M[N.two_wheels] = 0; }
      shapes(0x9E, 0x9F); colours(0x0E);
    } else shapes(0x9C, 0x9D);
    const n = P.inc(N.buggy_stopped);
    if (n === 8) return P.put_buggy_at_place();
    if (n === 0x10) return P.show_splash();
    if (n !== 0x18) return;
    M[N.buggy_stopped] = 7;
    if (!wet || P.inc(N.stop_stage) !== 4) return;
    P.put_buggy_at_place();
    P.show_buggy_red();
    M[N.bounce_velocity] = 0xF5; M[N.bounce_timer] = 1;
  };
  P.steer_buggy = () => {
    if (M[N.lights_left]) return;
    P.slide_buggy_sideways();
    if (pushed(UP) && !M[N.road_speed]) M[N.target_speed] = 1;
    const D = N.stick_direction;
    if (M[N.buggy_anim_timer] === 1) {
      if (pushed(RIGHT)) { if (M[D] !== 0x0C) M[D] += 2; }
      else if (pushed(LEFT)) { if (M[D]) M[D] -= 2; }
      else if (M[D] !== STRAIGHT) M[D] += M[D] < STRAIGHT ? 2 : -2;
    }
    const d = M[D], off = M[N.off_bridge_flag] && d === STRAIGHT;
    M[N.buggy_shape_a1] = off ? 0 : M[N.buggy_shapes_bump + d];
    M[N.buggy_shape_a2] = off ? 1 : M[N.buggy_shapes_bump + 1 + d];
    M[N.buggy_shape_b1] = M[N.buggy_shapes_level + d];
    M[N.buggy_shape_b2] = M[N.buggy_shapes_level + 1 + d];
    if (M[N.road_speed] && !P.dec(N.buggy_anim_timer)) P.pick_buggy_frame();
  };
  P.pick_buggy_frame = () => {
    M[N.buggy_anim_timer] = M[N.buggy_anim_rate];
    if (M[N.kerb_ride_state]) return P.draw_kerb_ride();
    if (M[N.two_wheels]) return P.draw_two_wheels();
    if (M[N.buggy_frame_toggle]) {
      shapes(M[N.buggy_shape_a1], M[N.buggy_shape_a2]);
      if (!M[N.jump_stage]) M[N.buggy_frame_toggle]--;
    } else {
      shapes(M[N.buggy_shape_b1], M[N.buggy_shape_b2]);
      if (!M[N.jump_stage]) M[N.buggy_frame_toggle]++;
    }
  };
  // across the screen, a pixel each time the count runs out
  P.slide_buggy_sideways = () => {
    const v = M[N.road_speed], d = M[N.stick_direction];
    if (M[N.jump_stage] || !v || d === STRAIGHT) return;
    if (d > STRAIGHT && M[N.wall_stage] >= 7 && M[N.wall_stage] < 0x80) {   // the wall holds it
      const e = 2 * M[N.road_right_kerb_low] - 0x40 & 255;
      if (e >= 0x50 && e < M[XR]) return;
    }
    const all = M[N.table_26C6 + v];
    M[N.slide_rate] = d === 0 || d === 0x0C ? all : d === 2 || d === 0x0A ? all >> 1 : all >> 2;
    let f = M[N.slide_fraction] - M[N.slide_rate];
    M[N.slide_fraction] = f;
    if (f >= 0) return;
    const step = M[N.slide_steps + d];
    const held = step & 0x80 ? M[N.edge_touch] === 1 || M[X] < 0x54 : M[N.edge_touch] === 2 || M[X] >= 0xE0;
    do {
      if (!held) { M[X] += step; M[XR] += step; }
      f = M[N.slide_fraction] + 8;
      M[N.slide_fraction] = f;
    } while (f < 256);
  };

  // --- a crash, 96 frames of bouncing
  P.crash_sequence = () => {
    if (!M[N.crash_count]) return;
    if (M[N.crash_count] === 1) {
      M[N.target_speed] = 0;
      P.reset_speedometer();
      M[0x44C0] = 0x51; M[0x44C1] = 0x52;
      M[N.shown_speed] = 0x32;
      if (M[N.road_speed] < 8) { M[N.crash_count] = 0; return; }
      M[N.bounce_timer] = 3; M[N.bounce_velocity] = 0xF8;
      if (M[N.two_wheels] || M[N.jump_stage]) {
        M[N.jump_stage] = M[N.two_wheels] = 0;
        P.play_effect(3);
        M[Y] = M[YR] = 0xE0;
      }
    }
    if (M[N.bounce_velocity] !== 9 && !P.dec(N.bounce_timer)) {
      M[N.bounce_timer] = 3;
      M[Y] += M[N.bounce_velocity]; M[YR] += M[N.bounce_velocity];
      if (P.inc(N.bounce_velocity) === 9) {
        if (M[N.crash_count] >= 0x60) { M[N.crash_count] = 0; return; }
        M[N.bounce_velocity] = 0xF8;
      }
    }
    const n = P.inc(N.crash_count);
    if (n & 1 && M[N.road_speed]) M[N.road_speed]--;
    if (n === 2 || n === 0x30) {
      M[XR] = M[X] + 2; M[YR] = M[Y] - 0x10;
      shapes(0, 1);
      picture(N.crash_shapes_1);
    } else if (n === 0x0C || n === 0x3C) {
      M[XR] = M[X]; M[YR] = M[Y] - 0x15;
      picture(N.crash_shapes_2);
    } else if (n === 0x18 || n === 0x48) picture(N.crash_shapes_3);
    else if (n === 0x24 || n === 0x54) {
      picture(N.crash_shapes_4);
      M[X] -= 2; M[YR] = M[Y] - 0x10;
    } else if (n === 0x60) P.show_wrecked_buggy();
  };
  P.show_wrecked_buggy = () => {
    shapes(0x86, 0x87);
    M[YR] = M[Y];
    if (M[X] >= 0xE0) M[X] = 0xE0;
    M[XR] = M[X] + 0x18;
  };

  // --- a jump off a log: up, and two smaller bounces
  P.jump_sequence = () => {
    if (!M[N.jump_stage]) return;
    if (M[N.jump_stage] === 1) {
      const fast = M[N.road_speed] >= 0x18;
      M[N.jump_velocity] = fast ? 0xF5 : 0xF9; M[N.jump_land_velocity] = fast ? 0x0C : 8;
      if (M[N.two_wheels]) { M[N.two_wheels] = M[N.jump_stage] = 0; M[N.crash_count]++; return; }
      M[N.bounce_velocity] = M[N.jump_velocity];
      M[N.bounce_timer] = 3;
      M[N.buggy_frame_toggle] = 1;
      M[N.jump_stage]++;
      P.play_effect(1);
      return;
    }
    if (P.dec(N.bounce_timer)) return;
    M[N.bounce_timer] = 3;
    M[Y] += M[N.bounce_velocity]; M[YR] = M[Y];
    if (!P.inc(N.bounce_velocity)) {               // the top
      M[N.buggy_frame_toggle] = 0;
      if (M[N.jump_stage] === 2) P.play_effect(2);
    }
    const v = M[N.bounce_velocity], stage = M[N.jump_stage];
    if (stage === 2 ? v === M[N.jump_land_velocity] : stage === 3 && v === 7) {
      M[N.bounce_velocity] = stage === 2 ? 0xFA : 0xFC;
      M[N.buggy_frame_toggle] = 1;
      M[N.jump_stage]++;
      P.play_effect(3);
    } else if (stage > 3 && v === 5) M[N.jump_stage] = 0;
  };

  // --- on two wheels
  const swap = (at, first, sets) => { for (const [v, ...to] of sets[M[at] === first ? 1 : 0]) for (const a of to) M[a] = v; };
  // the tyres turn by swapping these bytes of their shapes between two sets
  const LEFT_TREAD = [
    [[0x55, 0x40A2, 0x40A5, 0x40A8, 0x40AB, 0x40D4, 0x40D7, 0x40DA, 0x4125, 0x4128, 0x412B, 0x412E, 0x415A, 0x415D], [0x54, 0x40D1, 0x4154, 0x4157], [0x05, 0x41A4, 0x41A7], [0x15, 0x41AA, 0x41AD], [0xB5, 0x41DC], [0xD5, 0x41DF, 0x41E2, 0x41E6]],
    [[0x75, 0x40A2, 0x40A5, 0x40D4, 0x4125, 0x4128], [0xD5, 0x40A8, 0x40AB, 0x40D7, 0x40DA, 0x412B, 0x412E, 0x415A, 0x415D], [0x74, 0x40D1, 0x4154], [0x77, 0x4157], [0x07, 0x41A4, 0x41A7], [0x1D, 0x41AA, 0x41AD], [0xB7, 0x41DC], [0xD7, 0x41DF], [0xDD, 0x41E2, 0x41E5]],
  ];
  const RIGHT_TREAD = [
    [[0x55, 0x4222, 0x4225, 0x4228, 0x422B, 0x4252, 0x4255, 0x4258, 0x42A5, 0x42A8, 0x42AB, 0x42AE, 0x42D8, 0x42DB], [0x15, 0x424F, 0x42D2, 0x42D5], [0x50, 0x4326, 0x4329], [0x54, 0x432C, 0x432F], [0x5E, 0x435C], [0x57, 0x435F, 0x4362, 0x4365]],
    [[0x5D, 0x4222, 0x4225, 0x4252, 0x42A5, 0x42A8], [0x57, 0x4228, 0x422B, 0x4255, 0x4258, 0x42AB, 0x42AE, 0x42D8, 0x42DB], [0x1D, 0x424F, 0x42D2, 0x42D5], [0xD0, 0x4326, 0x4329], [0x74, 0x432C, 0x432F], [0xDE, 0x435C], [0xD7, 0x435F], [0x77, 0x4362, 0x4365]],
  ];
  const RAISED_TREAD = [
    [[0x55, 0xA392, 0xA41B], [0xD5, 0xA3E2, 0xA4EC], [0x51, 0xA3E6], [0x15, 0xA38F, 0xA418], [0x54, 0xA463, 0xA466], [0x40, 0xA49F], [0x95, 0xA4E9], [0x5E, 0xA4C9]],
    [[0x5D, 0xA392], [0xD7, 0xA3E2, 0xA4EC], [0xD1, 0xA3E6], [0x1D, 0xA418], [0x57, 0xA41B], [0xD4, 0xA463], [0x74, 0xA466], [0xC0, 0xA49F], [0x9D, 0xA4E9], [0x35, 0xA38F], [0xDE, 0xA4C9]],
  ];
  P.spin_wheels_left = () => swap(0x40A2, 0x55, LEFT_TREAD);
  P.spin_wheels_right = () => swap(0x4222, 0x55, RIGHT_TREAD);
  P.spin_wheels_raised = () => swap(0xA392, 0x55, RAISED_TREAD);
  P.draw_two_wheels = () => {
    M[YR] = M[Y] - 0x10;
    const down = () => { M[N.two_wheels] = 0; P.show_wrecked_buggy(); };
    if (M[N.road_speed] < 8) return down();
    const d = M[N.stick_direction];
    if (M[N.two_wheels_side]) {
      P.spin_wheels_left();
      if (d === 0) return down();
      M[XR] = M[X] + (d < STRAIGHT ? 2 : 3);
      if (d === STRAIGHT) shapes(4, 5); else if (d < STRAIGHT) shapes(2, 3); else shapes(6, 7);
    } else {
      P.spin_wheels_right();
      if (d === 0x0C) return down();
      M[X] = M[XR] + (d > STRAIGHT ? 2 : 3);
      if (d === STRAIGHT) shapes(0x0A, 0x0B); else if (d < STRAIGHT) shapes(0x0C, 0x0D); else shapes(8, 9);
    }
  };

  // --- up the ramp at the road's side, and down again
  const beyond = () => 2 * M[N.road_left_kerb_low] - 0x40 & 255;
  P.update_kerb_ride = () => {
    if (!M[N.kerb_ride_state]) { if (M[N.byte_23DE] >= 0x0A && beyond() >= M[X]) M[N.kerb_ride_state]++; return; }
    if (M[N.kerb_ride_state] !== 2) return;
    if (M[Y] >= 0xE0) return P.end_kerb_ride();
    M[Y] += M[N.kerb_fall_speed]; M[YR] = M[Y];
    M[N.kerb_fall_speed]++;
  };
  P.end_kerb_ride = () => { M[N.kerb_ride_state] = 0; P.show_wrecked_buggy(); M[Y] = M[YR] = 0xE0; };
  P.draw_kerb_ride = () => {
    if (M[N.kerb_ride_state] === 2) return;
    if (beyond() < P.io.vicRead(0)) return P.end_kerb_ride();
    shapes(0, 1);
    M[X] = M[XR] - 0x0A;
    const d = M[N.stick_direction];
    if (d === STRAIGHT) { M[Y] = M[YR] - 7; picture(N.raised_shapes_2); }
    else if (d < STRAIGHT) {
      if (M[Y] >= 0xBB) { M[YR] -= 2; M[Y] -= 2; }
      M[Y] = M[YR] - 8; picture(N.raised_shapes_3);
    } else {
      if (M[YR] < 0xE0) { M[Y] += 2; M[YR] += 2; }
      M[Y] = M[YR] - 6; picture(N.raised_shapes_1);
    }
    P.spin_wheels_raised();
  };

  // --- bridges and water
  P.check_bridge_rail = () => {
    if (M[N.crash_count] || M[N.jump_stage]) { M[N.off_bridge_flag] = 0; return; }
    if (!M[N.bridge_rails_on]) return P.check_bridge_water();
    wheelsOff((2 * M[N.road_left_kerb_low] - 0x44 & 255) >= M[X]);
  };
  P.check_bridge_water = () => {
    const e = 2 * M[N.road_right_kerb_low] - 0x38 & 255;
    wheelsOff(M[N.water_colour_on] && e >= 0x50 && e < M[X]);
  };
  const wheelsOff = off => {
    if (off) picture(N.buggy_shape_off_bridge);
    M[N.off_bridge_flag] = off ? 1 : 0;
  };
  P.place_buggy_on_bridge = () => {
    if (!M[N.stop_stage]) return;
    const lane = M[N.buggy_lane], at = (line, less) => 2 * M[line] - less & 255;
    if (!M[N.water_kind]) {
      const x = lane === 3 ? 0x30 : lane === 0 ? at(N.road_right_kerb_low, 0x60) : lane === 1 ? at(N.road_left_kerb_low, 0x1C) : at(N.verge_right_line_low, 0x38);
      M[N.buggy_place_x] = Math.min(x, 0xE7);
    } else M[N.buggy_place_x] = lane ? at(N.road_left_kerb_low, 0x5E) : Math.min(at(N.road_right_kerb_low, 0x22), 0xE7);
    P.put_buggy_at_place();
  };
  P.steer_in_water = () => {
    const go = by => { M[N.buggy_place_x] += by; M[X] += by; M[XR] += by; };
    const right = () => { if (M[N.buggy_place_x] !== 0xE7) go(1); };
    if (M[N.stop_stage]) {
      if (M[N.stop_stage] !== 4) return;
      if (M[N.bridges_far_row]) {
        const s = M[N.bridge_side_move];
        if (!s) return;
        if (s & 0x80) { M[N.bridge_side_move]++; go(-1); } else { M[N.bridge_side_move]--; right(); }
        return;
      }
    }
    if (M[N.buggy_place_x] > 0xA0) go(-1); else if (M[N.buggy_place_x] < 0xA0) right();
  };
  P.reset_speedometer = () => { for (let i = 0; i < 6; i += 2) { M[0x44BE + i] = 0x47; M[0x44BF + i] = 0x48; } };
  P.sink_buggy = () => {
    if (M[N.bounce_velocity] === 0x0C) { if (M[N.buggy_stopped] === 0xFF || M[N.edge_touch]) P.restart_after_stop(); return; }
    if (P.dec(N.bounce_timer)) return;
    M[Y] += M[N.bounce_velocity]; M[YR] = M[Y];
    M[N.bounce_timer] = 3;
    M[N.bounce_velocity]++;
  };
  P.put_buggy_at_place = () => {
    M[N.lower_expand_y] &= 0xFC; M[N.lower_expand_x] &= 0xFC;
    M[Y] = M[YR] = 0xE0;
    M[X] = M[N.buggy_place_x]; M[XR] = M[X] + 0x18;
  };
  P.show_splash = () => {
    M[N.lower_expand_x] |= 3; M[N.lower_expand_y] |= 3;
    M[Y] = M[YR] = 0xCB;
    M[X] = M[N.buggy_place_x] - 0x18; M[XR] = M[X] + 0x30;
  };
  P.restart_after_stop = () => {
    P.put_buggy_at_place();
    M[N.buggy_stopped] = 0;
    M[N.stick_direction] = STRAIGHT;
    M[N.buggy_anim_rate] = 0x0E;
    M[N.tunnel_in_count] = 0x38;
    P.show_buggy_red();
  };
  P.show_buggy_red = () => { shapes(0x86, 0x87); colours(2); P.engine_start_sound(); };
};
})(typeof window !== 'undefined' ? window : globalThis);
