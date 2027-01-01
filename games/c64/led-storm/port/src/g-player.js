// The player's car ($1FD5-$2605): what it drives on, its states, the steering and the speed.
(function (root) {
'use strict';
const N = root.LedStormNames;
root.LedStormGroups.player = function (P) {
  const M = P.M;
  const PT = N.pointer_or_temporary, STATE = N.player_state;
  const LEFT = 4, RIGHT = 8, UP = 1, DOWN = 2;
  // what the ground is at a place in screen memory: its character's kind in the stage's table
  // (the chips', for an actor below the screen: see find_ground)
  P.ground = at => {
    at &= 0xFFFF;
    return M[P.word(N.ground_table_pointer) + (at >= 0xD000 && at < 0xE000 ? P.io.read(at) : P.r(at)) & 0xFFFF];
  };
  const effect = n => P.w(N.effect_request, n);

  P.drive_player = () => {
    P.step_clock();
    M[N.actor_x_high] = 0;
    M[N.actor_y] = M[N.player_y_copy];
    M[N.work_1] = M[N.actor_frame] & 0x80; M[N.work_2] = M[N.actor_frame] & 0x7F;
    M[N.actor_frame] = 0;
    P.find_ground(0);
    P.setWord(N.player_ground_pointer, P.word(PT));
    for (let x = 0x12; x >= 0; x--) M[N.ground_samples + x] = P.ground(P.word(PT) + M[N.ground_sample_cells + x]);
    M[N.steer_controls] = 0xFF;
    M[PT] = 6;
    const controls = P.io.ciaRead(0) & 0x1F ^ 0x1F;
    M[N.player_controls] = controls;
    M[N.fire_history] = M[N.fire_history] >> 1 | (controls & 0x10 ? 0x80 : 0);
    const state = M[STATE];
    M[N.state_operand] = M[N.player_states + state]; M[N.state_operand_high] = M[N.player_states_high + state];
    P.STATES[state >> 1]();
  };
  // four hundredths of a second a step, in decimal
  P.step_clock = () => {
    const hundredths = P.add_decimal(M[N.clock_hundredths], 4, 0), seconds = P.add_decimal(M[N.clock_seconds], 0, hundredths >> 8);
    M[N.clock_hundredths] = hundredths;
    if ((seconds & 255) === 0x60) { M[N.clock_minutes]++; M[N.clock_seconds] = 0; } else M[N.clock_seconds] = seconds;
  };

  // --- the states
  P.skid_blocked = () => { M[STATE] = 0x12; P.player_knocked_back(); };
  P.player_knocked_back = () => { if (M[N.state_phase] > 0x14) M[N.state_phase] = 0x14; P.run_skid(DOWN); };
  P.player_skid_right = () => { if (M[N.ground_row_2_column_5] !== 0 || M[N.ground_row_4_column_5] !== 0) P.skid_blocked(); else P.run_skid(RIGHT); };
  P.player_skid_left = () => { if (M[N.ground_row_2_column_1] !== 0 || M[N.ground_row_4_column_1] !== 0) P.skid_blocked(); else P.run_skid(LEFT); };
  P.run_skid = controls => {
    M[N.player_controls] = M[N.steer_controls] = controls;
    if (!(M[N.step_count] & 1)) M[N.work_2]++;
    if (M[N.frogs_on_car] !== 0) P.shake_frogs_off();
    const pose = M[N.work_2];
    M[N.actor_frame] = (pose < 7 || pose === 0x0C ? 7 : pose) | M[N.work_1];
    if (--M[N.state_phase] === 0) M[STATE] = 0;
    P.steer();
  };
  P.player_change_vehicle = () => {
    const other = P.find_contact(0);
    if (other >= 0 && M[N.contact_while_jumping + M[N.actor_type + other]] & 0x80) { P.destroy_player(); return; }
    const steps = M[N.change_steps];
    if (steps === 4) M[N.work_1] ^= 0x80;
    M[N.actor_frame] = steps >= 2 && steps < 7 ? 6 : 0;
    M[N.player_colour]++;
    if (--M[N.change_steps] === 0) { M[N.player_colour] = 2; M[STATE] = 0; }
    P.set_player_picture();
  };
  P.player_fall = () => P.show_crash(0x12);
  P.player_destroyed = () => P.show_crash(0x0C);
  P.show_crash = pictures => {
    M[N.third_pointer_high] = pictures;
    M[N.player_controls] = 0; M[N.protection_steps] = 0;
    if (--M[N.state_phase] === 0) { M[N.state_phase] = 4; if (--M[N.state_steps] & 0x80) { P.call_carrier(); return; } }
    M[N.actor_frame] = M[N.state_steps] + pictures;
    P.let_speed_fall();
  };
  P.call_carrier = () => {
    M[STATE] = 0x0A;
    M[N.actor_y] = 0xFA;
    const x = P.find_free_slot();
    M[N.actor_type + x] = 3; M[N.actor_shape + x] = 0x11;
    M[N.actor_timer] = 0xC8;
    M[N.carrier_present] = 0xFF;
    effect(0x0A);
    P.let_speed_fall();
  };
  P.player_carried = () => {
    if (--M[N.actor_timer] === 0) M[N.fire_history] = 0x80;
    else if (M[N.actor_y] !== 0xC0) { M[N.actor_y] -= 2; M[N.player_controls] = 0; M[N.fire_history] = 0; }
    M[N.player_controls] &= LEFT | RIGHT; M[N.steer_controls] = M[N.player_controls];
    M[N.work_1] = 0; M[N.actor_frame] = 0;
    if ((M[N.fire_history] & 0xC0) === 0x80) { M[STATE] = 0x0C; M[N.player_controls] = 0; M[N.carrier_present] = 0; }
    P.steer();
  };
  P.player_dropped = () => {
    if (M[N.carrier_present] === 0) M[N.player_controls] = 0;
    else { M[STATE] = 4; M[N.state_phase] = 0xFF; M[N.state_steps] = 1; }
    P.set_player_picture();
  };
  P.player_jump = () => {
    M[N.steer_controls] = M[N.state_steps];
    if (M[N.state_phase] & 0x80) {
      if (--M[N.state_steps] & 0x80) { P.land_car(); return; }
      M[N.state_phase] = M[N.jump_pictures_times + M[N.state_steps]];
    }
    M[N.state_phase]--;
    const pod = P.find_contact(0);
    if (pod >= 0 && M[N.actor_type + pod] === 0x2C) M[N.actor_type + pod] = 0x2E;
    M[N.player_controls] &= LEFT | RIGHT;
    if (M[N.state_steps] === 0) {
      M[PT] = 6; M[N.actor_frame] = 0;
      const other = P.find_contact(0);
      if (other >= 0) {
        const what = M[N.contact_while_jumping + M[N.actor_type + other]];
        if (what & 0x80) { P.land_on(what); return; }
        P.hit(other, what, 5);
      }
    }
    P.steer();
  };
  // what a contact makes of the other actor, or nothing
  P.hit = (other, what, frame) => { if (what !== 0) { M[N.actor_type + other] = what; M[N.actor_frame + other] = frame; } };
  P.land_car = () => {
    effect(1);
    for (let x = 8; x >= 0; x--) if (P.ground(P.word(N.player_ground_pointer) + M[N.landing_cells + x]) & 0x3F) { P.destroy_player(); return; }
    const other = P.find_contact(0);
    M[PT] = 6;
    if (other >= 0) {
      const what = M[N.contact_while_jumping + M[N.actor_type + other]];
      if (what & 0x80) { P.land_on(what); return; }
      P.hit(other, what, 5);
    }
    M[STATE] = 0;
    P.steer();
  };
  P.land_on = what => {
    M[N.state_steps] = 0xFF;
    if ((what & 0x7F) === 6) { P.destroy_player(); return; }
    M[STATE] = what & 0x7F;
    P.steer();
  };
  P.destroy_player = () => { effect(4); P.start_crash(6, 6); };
  P.start_crash = (state, steps) => {
    M[STATE] = state; M[N.state_steps] = steps;
    M[N.player_controls] = 0; M[N.fire_history] = 0;
    M[N.state_phase] = 1;
    M[N.player_colour] = 2; M[N.actor_colour] = 2;
    P.let_speed_fall();
  };

  // --- driving
  P.player_normal = () => {
    if (M[N.frogs_on_car] !== 0) P.count_shakes();
    P.check_contact();
  };
  P.count_shakes = () => {
    const way = M[N.player_controls] & (LEFT | RIGHT);
    if (way === M[N.last_shake_direction]) {
      if (!(++M[N.shake_steps] & 3)) M[N.shake_count] = 0;
      return;
    }
    M[N.last_shake_direction] = way;
    M[N.shake_count]++;
    M[N.shake_steps] = 0;
    if (M[N.shake_count] === 6) P.shake_frogs_off();
  };
  P.check_contact = () => {
    const other = P.find_contact(0);
    M[PT] = M[N.frogs_on_car] !== 0 ? 5 : 6;
    if (other >= 0) {
      const type = M[N.actor_type + other];
      let what;
      if (M[N.protection_steps] !== 0) { effect(1); what = M[N.contact_while_jumping + type]; } else what = M[N.contact_while_driving + type];
      if (what === 0x86) { P.destroy_player(); return; }
      if (what & 0x80) M[STATE] = what & 0x7F; else P.hit(other, what, 4);
    }
    P.add_score(M[N.points_for_speed + M[N.player_speed]]);
    P.check_road_obstacle();
  };
  P.check_road_obstacle = () => {
    const side = M[N.ground_row_1_column_2] === 0x20 ? 0 : M[N.ground_row_1_column_4] === 0x20 ? 2 : -1;
    if (side < 0) { P.check_edges(); return; }
    M[N.third_pointer] = side;
    const row = (((M[N.actor_y] - 0x4A & 255) >> 3) + M[N.road_fine_row] >> 2) + M[N.cache_first_row] & 7;
    M[N.second_pointer] = M[N.row_cache_low + row]; M[N.second_pointer_high] = M[N.row_cache_high + row];
    let column = 0x13 + side + M[N.road_column] & 255;
    if (column >= 0x50) column -= 0x50;
    const at = P.word(N.second_pointer) + (column >> 2);
    if (M[at] === 0x3E) M[at] = 0x3F;
    if (M[N.protection_steps] !== 0) { P.check_edges(); return; }
    effect(1);
    P.start_skid(0x0E + side);
  };
  P.start_skid = state => { M[STATE] = state; M[N.state_phase] = 0x14; M[N.player_controls] = DOWN; P.choose_speed(); };
  P.check_edges = () => {
    const ahead = M[N.ground_row_1_column_3], left = M[N.ground_row_1_column_2], right = M[N.ground_row_1_column_4];
    if (ahead & 0x80 && M[N.ground_row_6_column_4] & 0x80) { effect(5); P.start_crash(8, 7); return; }
    if (left === 2) { effect(6); M[N.player_controls] = RIGHT | DOWN; P.move_right(); return; }
    if (right === 4) { effect(6); M[N.player_controls] = LEFT | DOWN; P.move_left(); P.steer_right(); return; }
    if (ahead & 6) { P.start_skid(0x0E + (ahead & 4 ? 2 : 0)); return; }
    if (left === 0x40 || ahead === 0x40 || right === 0x40) { P.check_frogs_on_car(); return; }
    P.read_fire();
  };
  P.check_frogs_on_car = () => { if (M[N.frogs_on_car] !== 0) P.shake_frogs_off(); P.start_jump(0x14); };
  P.read_fire = () => {
    const fire = M[N.fire_history], controls = M[N.player_controls];
    if (!(fire & 0x80)) { P.steer(); return; }
    if (!(fire & 0x40) && !(controls & DOWN)) { if (M[N.frogs_on_car] !== 0) P.steer(); else P.start_jump(4); return; }
    if (controls & (LEFT | RIGHT) || !(controls & DOWN)) { P.steer(); return; }
    M[N.player_controls] = controls ^ (UP | DOWN);
    M[N.change_steps] = 9;
    M[STATE] = 2;
    effect(0x0D);
    P.set_player_picture();
  };
  P.start_jump = length => {
    M[N.jump_length] = length;
    M[N.state_steps] = 3; M[N.state_phase] = 0xFF;
    M[STATE] = 4;
    effect(0);
    P.set_player_picture();
  };

  // --- steering moves the road and everything on it the other way
  P.steer = () => {
    let free = true;
    if (!(M[N.player_controls] & LEFT)) free = false;
    else if (M[N.steer_controls] & 0x80) { M[N.actor_frame] = 1; free = !((M[N.ground_row_2_column_1] | M[N.ground_row_5_column_1]) & 0x3F); }
    if (free) P.move_left();
    P.steer_right();
  };
  P.move_left = () => {
    M[PT]--; M[N.background_column]--;
    for (let x = 9; x > 0; x--) if (!(M[N.actor_type + x] & 0x80)) P.move_actor_right(x, 2);
    const fine = M[N.road_fine_column] + 4 & 255;
    M[N.road_fine_column] = fine & 6;
    if (fine < 8) return;
    if (M[N.road_column] === 0) M[N.road_column] = 0x50;
    M[N.road_column]--;
  };
  P.steer_right = () => {
    if (!(M[N.player_controls] & RIGHT)) { P.choose_speed(); return; }
    if (M[N.steer_controls] & 0x80) { M[N.actor_frame] = 2; if ((M[N.ground_row_2_column_5] | M[N.ground_row_5_column_5]) & 0x3F) { P.choose_speed(); return; } }
    P.move_right();
  };
  P.move_right = () => {
    M[PT]--; M[N.background_column]++;
    for (let x = 9; x > 0; x--) if (!(M[N.actor_type + x] & 0x80)) P.move_actor_left(x, 2);
    const fine = M[N.road_fine_column] - 4;
    M[N.road_fine_column] = fine & 6;
    if (fine < 0) { M[N.road_column]++; if (M[N.road_column] === 0x50) M[N.road_column] = 0; }
    P.choose_speed();
  };

  // --- the speed: the car's height on the screen says it
  P.choose_speed = () => {
    const steps = M[N.state_steps];
    if (!(steps & 0x80)) { M[N.actor_frame] = M[N.jump_poses + steps]; P.set_player_picture(); return; }
    if (!(M[N.player_controls] & UP)) { P.brake(); return; }
    const speed = M[N.player_speed], lifted = M[N.work_2] === 3;
    if (speed >= M[PT]) {
      if (M[N.actor_frame] === 0 && lifted && M[N.ramp_boost] !== 0) { M[N.ramp_boost]--; M[N.actor_frame] = 3; }
      P.hold_top_speed();
      return;
    }
    if ((speed === 1 || (M[N.ramp_boost] === 5 && lifted)) && M[N.actor_frame] === 0) { M[N.actor_frame] = 3; M[N.ramp_boost] = 5; effect(0x0C); }
    const y = M[N.actor_y];
    if (y < 0xAD) { P.hold_top_speed(); return; }
    M[N.actor_y] = (y & 0xFE) - 2;
    P.limit_speed();
  };
  P.hold_top_speed = () => { M[N.player_speed] = M[PT]; M[N.actor_y] = 0xAC; P.set_player_picture(); };
  P.limit_speed = () => { if (M[PT] < M[N.player_speed]) M[N.actor_y]++; P.speed_from_height(); };
  P.brake = () => {
    if (M[N.player_controls] & DOWN && M[N.player_speed] >= 2) M[N.actor_y] += 2;
    P.let_speed_fall();
  };
  P.let_speed_fall = () => {
    const y = M[N.actor_y];
    if (y < 0xC0) { M[N.actor_y]++; P.speed_from_height(); return; }
    if (y > 0xC0) {
      if (M[N.step_count] & 3 || M[N.player_speed] === 1) { P.set_player_picture(); return; }
      if ((--M[N.player_speed] & 255) !== 0) { P.set_player_picture(); return; }
    }
    P.limit_speed();
  };
  P.speed_from_height = () => { M[N.player_speed] = ((0xC0 - M[N.actor_y] & 255) >> 2) + 1; P.set_player_picture(); };

  // --- the picture
  P.set_player_picture = () => {
    M[N.actor_colour] = M[N.player_colour];
    if (M[N.protection_steps] !== 0 && M[N.step_count] & 1) {
      M[N.protection_steps]--;
      M[N.actor_frame] |= M[N.work_1];
      M[N.actor_colour] = 5; M[N.actor_shape] = 0x46;
      return;
    }
    // on the road's last row the car drives straight
    const pose = M[N.road_row_low] === 0 && M[N.road_row_high] === 0x9C ? 0 : M[N.actor_frame];
    M[N.actor_frame] = pose | M[N.work_1];
    const frame = M[N.actor_frame];
    if (frame & 0x80) M[N.actor_shape] = M[N.motorbike_pictures + (frame & 0x7F)]; else P.set_car_picture(frame);
  };
  P.set_car_picture = pose => { M[N.actor_shape] = M[N.car_pictures + pose]; };

  P.STATES = ['player_normal', 'player_change_vehicle', 'player_jump', 'player_destroyed', 'player_fall', 'player_carried', 'player_dropped',
    'player_skid_right', 'player_skid_left', 'player_knocked_back', 'check_frogs_on_car' /* on a ramp */].map(name => () => P[name]());

  // --- a stage's start: the car drives in, and on stage 1 waits for the countdown
  P.player_enter = () => {
    const y = M[N.actor_y];
    if (y === 0xC0) { P.count_down(); return; }
    M[N.actor_y] -= 2;
    if (y === 0xC2) {
      if (M[N.stage_number] !== 0) { P.bring_rival_in(1); P.begin_race(); return; }
      M[N.background_off] = 0xFF;
      M[N.player_speed] = 0; M[N.actor_x_high_9] = 0;
      M[N.countdown_digit] = 3; M[N.countdown_steps] = 0x19;
      M[N.actor_type_9] = 2; M[N.actor_shape_9] = 0;
      effect(3);
    }
    P.set_car_picture(0);
  };
  P.count_down = () => {
    if (--M[N.countdown_steps] !== 0) return;
    M[N.countdown_steps] = 0x19;
    if (!(--M[N.countdown_digit] & 0x80)) return;
    P.start_rival();
    P.begin_race();
  };
  P.begin_race = () => {
    M[N.actor_type_9] = 0xFF;
    M[N.actor_type] = 0;
    M[N.background_off] = M[N.stage_background_switch];
    M[N.player_speed] = 1;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
