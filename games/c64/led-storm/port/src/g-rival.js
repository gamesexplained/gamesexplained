// The rival ($31DF-$3603), always in slot 1: ten states, a joystick of its own (rival_controls), and
// a stretch of each stage that it stays away from.
(function (root) {
'use strict';
const N = root.LedStormNames;
root.LedStormGroups.rival = function (P) {
  const M = P.M;
  const PT = N.pointer_or_temporary, P6 = N.third_pointer, KIND = N.third_pointer_high;
  const TYPE = N.actor_type, FRAME = N.actor_frame, X = N.actor_x, XH = N.actor_x_high, Y = N.actor_y, COLOUR = N.actor_colour, SHAPE = N.actor_shape;
  const STEPS = N.actor_vertical_speed, TIMER = N.actor_timer;
  const STATE = N.rival_state, CONTROLS = N.rival_controls, SPEED = N.rival_speed;
  const FASTER = 1, SLOWER = 2, LEFT = 4, RIGHT = 8;
  const under = y => P.ground(P.word(PT) + y);

  P.start_rival = () => { M[SPEED] = 1; M[CONTROLS] = FASTER; M[STATE] = 0x12; };
  P.bring_rival_in = x => { M[TYPE + x] = 0x29; M[SPEED] = 1; M[CONTROLS] = FASTER; P.rival_leaves_top(x); };
  P.crash_rival = x => { M[TYPE + x]--; if (M[STATE] === 0x10) P.run_rival(x); else P.crash_rival_as(x, 0x10, 6); };
  P.run_rival = x => {
    const state = M[STATE];
    if (state & 0x80) { P.return_rival(x); return; }
    M[N.rival_routine_operand] = M[N.rival_routines + state]; M[N.rival_routine_operand_high] = M[N.rival_routines_high + state];
    P.RIVAL_STATES[state >> 1](x);
  };
  // a clear place across the road on the screen row at from, looked for to the left from a random one:
  // the column, or below zero
  P.clear_column = (x, from) => {
    let column = (P.random_byte() & 0x1F) + 4;
    M[N.saved_actor] = x;
    while (P.ground(from + column) !== 0) if ((column -= 4) < 0) break;
    return column;
  };
  P.place_rival = (x, column, state, controls) => {
    M[X + x] = (column << 2) + 0x0C; M[XH + x] = 0;
    M[STATE] = state; M[CONTROLS] = controls;
  };
  P.return_rival = x => {
    if (P.in_absent_rows() || P.random_byte() & 0x1F) return;
    M[Y + x] = 0xFA;
    const column = P.clear_column(x, 0xC799);
    if (column < 0) return;
    P.place_rival(x, column, 2, FASTER);
    M[SPEED] = M[N.player_speed];
  };
  P.in_absent_rows = () => {
    const y = M[N.stage_number] << 2, row = P.word(N.road_row_low), at = N.rival_absent_rows + y;
    return row >= P.word(at) && row < P.word(at + 2);
  };

  // --- driving
  P.rival_first_start = x => { if (M[N.step_count] & 3 && M[SPEED] < 7) M[SPEED]++; P.drive_rival(x); };
  P.rival_behind = x => {
    if (M[N.step_count] < 2) { M[CONTROLS] &= LEFT | RIGHT; if (P.random_byte() & 3) M[CONTROLS] |= FASTER; }
    if (M[Y + x] < M[Y]) M[STATE] = 4;
    P.steer_rival(x);
  };
  P.rival_ahead = x => {
    M[PT] = P.in_absent_rows() ? FASTER : SLOWER;
    M[CONTROLS] = M[CONTROLS] & (LEFT | RIGHT) | M[PT];
    if (M[Y + x] >= M[Y]) M[STATE] = 2;
    P.steer_rival(x);
  };
  P.steer_rival = x => {
    if (!(M[N.step_count] & 3) && !(P.random_byte() & 3)) {
      M[CONTROLS] &= FASTER | SLOWER;
      const chance = P.random_byte() & 7;
      if (chance & 1) { if (M[X + x] !== M[X]) M[CONTROLS] |= M[X + x] > M[X] ? LEFT : RIGHT; }
      else if (!(chance & 2)) M[CONTROLS] |= M[N.rival_sides + (chance >> 2)];
    }
    P.drive_rival(x);
  };
  P.drive_rival = x => {
    M[KIND] = M[FRAME + x] & 0x80;
    M[FRAME + x] = 0;
    if ((M[FRAME] & 0x80) !== M[KIND] && !(P.random_byte() & 3)) { M[STATE] = 6; M[CONTROLS] = 0; M[TIMER + x] = 9; }
    M[N.saved_actor] = x;
    const other = P.find_contact(x);
    if (other >= 0 && M[N.contact_while_jumping + M[TYPE + other]] === 0x0B) { M[TYPE + other] = 0x0B; M[FRAME + other] = 5; }
    P.rival_avoid_walls(x);
  };
  P.rival_avoid_walls = x => {
    if (P.find_ground(x)) {
      if (under(0x28) !== 0) M[CONTROLS] = M[CONTROLS] & 3 | RIGHT;
      else if (under(0x2C) !== 0) M[CONTROLS] = M[CONTROLS] & 3 | LEFT;
      if (under(1) & 0x40 || under(3) & 0x40) { M[STEPS + x] = 3; M[TIMER + x] = 0xFF; M[STATE] = 8; M[CONTROLS] = 0; }
      if (under(2) & 0x80 && under(0x7A) & 0x80) { P.crash_rival_as(x, 0x0E, 7); return; }
    }
    P.move_rival(x);
  };
  P.move_rival = x => {
    const controls = M[CONTROLS];
    M[FRAME + x] = 0;
    if (!(M[N.step_count] & 0x0F)) {
      if (controls & FASTER && M[SPEED] < 7) M[SPEED]++;
      if (controls & SLOWER && M[SPEED] >= 3) M[SPEED]--;
    }
    if (controls & LEFT) { M[X + x] -= 2; M[FRAME + x]++; }
    if (controls & RIGHT) { M[X + x] += 2; M[FRAME + x] = 2; }
    M[PT] = controls >> 4;
    P.move_rival_down_screen(x);
  };
  P.move_rival_down_screen = x => {
    M[P6] = M[SPEED] << 1;
    const y = M[Y + x] += M[N.work_1] - M[P6];
    if ((y & 255) < 0x14) P.rival_leaves_bottom(x);
    else if ((y & 255) < 0x36) P.rival_leaves_top(x);
    else P.set_rival_picture(x);
  };
  P.rival_leaves_bottom = x => { M[TIMER + x] = P.random_byte() & 0x1F | 0x20; M[STATE] = 0x0C; M[COLOUR + x] = 6; };
  P.rival_leaves_top = x => { M[TIMER + x] = (P.random_byte() & 0x1F) + 0x10; M[Y + x] = 0xFF; M[STATE] = 0x0A; };
  P.set_rival_picture = x => {
    if (M[X + x] >= 0xAC) { P.rival_leaves_top(x); return; }
    const frame = M[FRAME + x] |= M[KIND];
    M[SHAPE + x] = frame & 0x80 ? M[N.motorbike_pictures + (frame & 0x7F)] : M[N.car_pictures + frame];
  };

  // --- a change of vehicle, a jump, a fall, an explosion, and the time away
  P.rival_change_vehicle = x => {
    M[KIND] = M[FRAME + x] & 0x80;
    const steps = M[TIMER + x];
    if (steps === 4) M[KIND] ^= 0x80;
    M[FRAME + x] = steps >= 2 && steps < 7 ? 6 : 0;
    if (--M[TIMER + x] === 0) M[STATE] = 4;
    P.move_rival_down_screen(x);
  };
  P.rival_jump = x => {
    M[KIND] = M[FRAME + x] & 0x80;
    if (M[TIMER + x] & 0x80) {
      if (--M[STEPS + x] & 0x80) { P.land_rival(x); return; }
      M[TIMER + x] = M[N.rival_jump_times + M[STEPS + x]];
    }
    M[TIMER + x]--;
    M[FRAME + x] = M[N.jump_poses + M[STEPS + x]];
    P.move_rival_down_screen(x);
  };
  P.land_rival = x => {
    P.find_ground(x);
    M[N.saved_actor] = x;
    for (let i = 8; i >= 0; i--) if (under(M[N.landing_cells + i]) & 0x3F) { P.explode_rival(x); return; }
    M[STATE] = 4;
    P.move_rival_down_screen(x);
  };
  P.explode_rival = x => P.crash_rival_as(x, 0x10, 6);
  P.crash_rival_as = (x, state, steps) => {
    M[STATE] = state; M[STEPS + x] = steps;
    M[SPEED] = 0; M[CONTROLS] = 0;
    M[TIMER + x] = 1;
    P.move_rival_down_screen(x);
  };
  P.rival_wait_for_road = () => { M[STATE] = 0xFF; };
  P.rival_gone_ahead = x => {
    if (--M[TIMER + x] !== 0) return;
    if (P.in_absent_rows()) { P.rival_wait_for_road(); return; }
    const column = P.clear_column(x, 0xC4A1);
    if (column < 0) { M[STATE] = column; return; }
    P.place_rival(x, column, 4, SLOWER);
    M[SPEED] = 2;
  };
  P.rival_left_behind = x => { M[Y + x] = 0xFF; if (--M[TIMER + x] === 0) M[STATE] = 0xFF; };
  P.rival_fall = x => P.show_rival_crash(x, 0x12);
  P.rival_explode = x => P.show_rival_crash(x, 0x0C);
  P.show_rival_crash = (x, pictures) => {
    M[P6] = pictures;
    M[COLOUR + x] = 2;
    M[KIND] = M[FRAME + x] & 0x80;
    if (--M[TIMER + x] === 0) { M[TIMER + x] = 4; if (--M[STEPS + x] & 0x80) { M[COLOUR + x] = 6; P.rival_leaves_bottom(x); return; } }
    M[FRAME + x] = M[STEPS + x] + pictures;
    P.move_rival_down_screen(x);
  };
  P.RIVAL_STATES = ['move_with_road', 'rival_behind', 'rival_ahead', 'rival_change_vehicle', 'rival_jump', 'rival_gone_ahead',
    'rival_left_behind', 'rival_fall', 'rival_explode', 'rival_first_start'].map(name => x => P[name](x));
};
})(typeof window !== 'undefined' ? window : globalThis);
