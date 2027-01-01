// The ten actors ($1E91-$1FD4, $2606-$31DE): their sprites, the routine of each of their 83 types but
// the player's and the rival's, and what they share: the ground under one, a step to the side, a
// contact, a free slot. x is the actor's slot, 0 to 9, throughout.
(function (root) {
'use strict';
const N = root.LedStormNames;
root.LedStormGroups.actors = function (P) {
  const M = P.M;
  const PT = N.pointer_or_temporary, P4 = N.second_pointer, P6 = N.third_pointer;
  const TYPE = N.actor_type, FRAME = N.actor_frame, X = N.actor_x, XH = N.actor_x_high, Y = N.actor_y, COLOUR = N.actor_colour, SHAPE = N.actor_shape;
  const SPEED = N.actor_vertical_speed, TIMER = N.actor_timer;
  const effect = n => P.w(N.effect_request, n);

  // --- from actors to sprites: returns how many, the player's own first
  P.build_sprites = () => {
    M[N.build_count] = 0;
    P.add_actor_sprites(0);
    M[N.sprite_count] = M[N.build_count];
    for (let x = 3; x >= 0; x--) { M[N.player_sprite_heights + x] = M[N.sprite_y + x]; M[N.sprite_y + x] = 0x3D + x; }
    for (let x = 9; x > 0; x--) if (!(M[TYPE + x] & 0x80) && P.add_actor_sprites(x)) return 0x14;
    return M[N.build_count];
  };
  // true once all twenty sprites are taken
  P.add_actor_sprites = x => {
    const beyond = M[XH + x];
    M[N.work_1] = beyond;
    let left = M[X + x];
    if (beyond !== 0) { left = 0x40 - left & 255; if (left >= 0x10) return false; left = -left & 255; } else if (left >= 0xB8) return false;
    M[P4] = left;
    const shape = M[SHAPE + x], list = M[N.shape_list_low + shape] | M[N.shape_list_high + shape] << 8;
    P.setWord(PT, list);
    M[P4 + 1] = M[Y + x]; M[P6] = M[COLOUR + x];
    M[N.saved_actor] = x;
    let n = M[N.build_count], y = 1;
    for (let more = M[list]; ; ) {
      M[N.sprite_shape + n] = M[list + y];
      const across = M[list + y + 1], sum = across + left;
      M[N.sprite_x + n] = sum;
      // a part that would start past the left edge is left out
      if (across & 0x80 || sum < 0x100 || beyond !== 0) {
        M[N.sprite_y + n] = M[list + y + 2] + M[Y + x]; M[N.sprite_colour + n] = M[COLOUR + x];
        if (++n === 0x14) { M[P6 + 1] = more; return true; }
      }
      y += 3;
      if (--more === 0) { M[P6 + 1] = 0; break; }
    }
    M[N.build_count] = n;
    return false;
  };
  // by height, with a shell sort; those off the screen last
  P.sort_sprites = count => {
    M[N.sort_gap] = count; M[PT] = count;
    if (count === 0) { M[N.sprites_ready] = 0; return; }
    let shown = count;
    for (let x = 0x14; x >= 0; x--) {
      M[N.sprite_order + x] = x;
      let key = 0xFF;
      if (x < count) {
        const left = M[N.sprite_x + x], y = M[N.sprite_y + x];
        if (left !== 0 && left < 0xAC && y >= 0x3D) key = y; else shown--;
      }
      M[N.sprite_sort_keys + x] = key;
    }
    M[N.sprites_ready] = shown;
    for (let gap = count >> 1; gap !== 0; gap >>= 1) { M[PT] = gap; P.sort_round(gap, M[N.sort_gap] - gap); }
    M[PT] = 0;
    let x = M[N.sprite_count] - 1 & 255;
    do { M[N.sprite_y + x] = M[N.player_sprite_heights + x]; x = x - 1 & 255; } while (!(x & 0x80));
    P.w(N.new_list_ready, x);
  };
  P.sort_round = (gap, end) => {
    const order = N.sprite_order, keys = N.sprite_sort_keys;
    M[N.sort_end_operand] = end;
    let first = 0;
    do {
      let i = first;
      for (; i >= 0; i -= gap) {
        M[P4 + 1] = i;
        const j = i + gap, a = M[order + i], b = M[order + j];
        if (M[keys + a] <= M[keys + b]) break;
        M[P6] = j;
        M[order + i] = b; M[order + j] = a;
      }
      first++;
    } while (first < end);
    M[P4] = first;
  };

  // --- one step of every actor, the player first
  P.run_actors = () => {
    M[N.step_count]++;
    if (M[N.road_end_flag] !== 0) { P.stage_end_animation(); return; }
    let type = M[TYPE];
    M[N.player_routine_operand] = M[N.actor_handlers_low + type]; M[N.player_routine_high] = M[N.actor_handlers_high + type];
    P.ACTORS[type](0);
    M[N.player_y_copy] = M[Y];
    M[N.work_1] = M[N.player_speed] << 1;
    for (let x = 9; x > 0; x--) {
      type = M[TYPE + x];
      if (type & 0x80) continue;
      M[N.actor_routine_operand] = M[N.actor_handlers_low + type]; M[N.actor_routine_high] = M[N.actor_handlers_high + type];
      P.ACTORS[type](x);
    }
  };
  // after the last row of road: everything off the top, then the CHECK POINT banner for 50 steps
  P.stage_end_animation = () => {
    if (M[N.road_end_flag] === 0xFE) { if (M[N.step_count] >= 0x32) M[N.road_end_flag]--; return; }
    let moving = 0;
    for (let x = 9; x >= 0; x--) { const y = M[Y + x]; if (y < 0xF6 && y >= 0x0A) { M[Y + x] = y - 4; moving++; } }
    if (moving !== 0) return;
    M[N.road_end_flag]--;
    P.vic(0x1B, 0); P.vic(0x17, 0xFF); P.vic(0x1D, 0xFF);
    M[N.rival_x] = 0x18; M[N.rival_y] = 0x70; M[N.rival_shape] = 0x40;
    M[N.rival_frame] = 0; M[N.rival_x_high] = 0; M[N.rival_type] = 0;
    M[N.step_count] = 0;
    M[N.rival_colour] = 2;
  };

  // --- what the types share
  P.remove_actor = x => { M[TYPE + x] = 0xFF; };
  P.move_with_road = x => P.move_down(x, M[N.work_1]);
  P.move_down = (x, by) => { const y = M[Y + x] + by; if (y > 255) P.remove_actor(x); else M[Y + x] = y; };
  P.stand = (x, shape, colour) => { M[SHAPE + x] = shape; M[COLOUR + x] = colour; P.move_with_road(x); };
  // the ground under an actor: its place in screen memory, or false when it is not over the road
  P.find_ground = x => {
    const y = M[Y + x] - 0x4A;
    if (y < 0) return false;
    const row = y >> 2 & 0xFE;
    // the table ends 25 lines above the lowest place an actor can be: below that the game reads on into
    // the lines of the sprites' splits, and looks for the ground anywhere in memory or in the chips
    M[PT] = P.r(N.screen_row_3_offset + row); M[PT + 1] = P.r(N.screen_row_3_high + row);
    const left = M[X + x] - 0x10;
    if (left < 0 || left >> 2 >= 0x26) return false;
    P.setWord(PT, P.word(PT) + (left >> 2));
    M[PT + 1] |= 0xC4;
    return true;
  };
  const under = y => P.ground(P.word(PT) + y);
  P.move_actor_right = (x, by) => {
    let to = M[X + x] + by;
    if (M[XH + x] === 0) { if (to > 255) M[XH + x]++; } else { to &= 255; if (to >= 0x40) { to -= 0x40; M[XH + x]--; } }
    M[X + x] = to;
  };
  P.move_actor_left = (x, by) => {
    M[N.saved_x_for_move] = by;
    if (M[XH + x] !== 0) {
      const to = M[X + x] - by;
      if (to >= 0) { M[X + x] = to; return; }
      if (--M[XH + x] === 0) { M[X + x] = to; return; }
    }
    const to = M[X + x] - by;
    if (to >= 0) { M[X + x] = to; return; }
    M[X + x] = to & 0x3F;
    M[XH + x]++;
  };
  // the highest slot whose picture overlaps that of x, or -1. A frog on the car does not count
  P.find_contact = x => {
    const left = M[X + x], y = M[Y + x], shape = M[SHAPE + x];
    if (M[XH + x] !== 0 || left >= 0xAC) return -1;
    M[P4] = left; M[P4 + 1] = y;
    const width = M[PT] = M[N.shape_widths + shape], height = M[PT + 1] = M[N.shape_heights + shape];
    M[N.saved_actor] = x;
    for (let i = 9; i > 0; i--) {
      const type = M[TYPE + i];
      if (i === x || type & 0x80 || type === 0x12 || M[XH + i] !== 0) continue;
      const wide = M[N.shape_widths + M[SHAPE + i]], high = M[N.shape_heights + M[SHAPE + i]], across = left - M[X + i], down = y - M[Y + i];
      if (wide === 0 || high === 0) continue;
      if (across >= 0 ? across >= wide : -across >= width) continue;
      if (down >= 0 ? down >= high : -down >= height) continue;
      return i;
    }
    return -1;
  };
  P.find_free_slot = () => { for (let x = 9; x > 0; x--) if (M[TYPE + x] & 0x80) return x; return 9; };
  // for an actor that makes another: when all are taken, 9, or 8 for the actor in 9
  P.find_other_free_slot = x => {
    const last = x === 9 ? 8 : 9;
    M[N.no_free_slot] = last;
    for (let i = 9; i > 0; i--) if (M[TYPE + i] & 0x80) return i;
    return last;
  };

  // --- the countdown, and the carrier that brings the car back
  P.countdown_number = x => { M[SHAPE + x] = M[N.countdown_digit]; M[X + x] = 0x5E; M[Y + x] = 0x60; M[COLOUR + x] = 0x0E; };
  P.run_carrier = x => {
    if (M[N.carrier_present] & 0x80) {
      M[X + x] = M[X] - 6;
      M[Y + x] = M[Y] + 1 + (M[X] >= 6 ? 1 : 0);       // with the carry of the subtraction
      M[COLOUR + x] = 0x0B;
      M[XH + x] = M[XH];
      return;
    }
    M[Y + x] += 2;
    if (M[Y + x] === 0xD0) M[N.carrier_present]++;
    if (M[Y + x] === 0xFA) P.remove_actor(x);
  };

  // --- barriers
  P.start_barrier = x => { M[TYPE + x] = 5; M[COLOUR + x] = 2; P.move_actor_right(x, 4); P.run_barrier(x); };
  P.run_barrier = x => { M[SHAPE + x] = M[N.barrier_pictures + (M[N.step_count] >> 2 & 3)]; P.move_with_road(x); };
  P.split_barrier = x => {
    M[N.saved_actor] = x;
    effect(1);
    const y = P.find_other_free_slot(x);
    M[TYPE + x] = 0x0D; M[TYPE + y] = 0x0E;
    M[FRAME + x] = 0; M[FRAME + y] = 0; M[XH + y] = 0;
    M[SPEED + x] = 6; M[SPEED + y] = 6;
    M[COLOUR + y] = 2;
    M[SHAPE + x] = 0x21; M[SHAPE + y] = 0x21;
    const left = M[X + x] - 6;
    M[X + x] = left;
    M[X + y] = (left & 255) + 0x0B + (left >= 0 ? 1 : 0);
    M[Y + y] = M[Y + x];
  };
  P.run_left_half = x => {
    if (!(M[N.step_count] & 3)) { M[SPEED + x]--; if ((++M[SHAPE + x] & 255) === 0x25) M[SHAPE + x] = 0x21; }
    P.move_actor_left(x, 2);
    P.fly_half_up(x);
  };
  P.run_right_half = x => {
    if (!(M[N.step_count] & 3)) { M[SPEED + x]--; if ((--M[SHAPE + x] & 255) === 0x20) M[SHAPE + x] = 0x24; }
    P.move_actor_right(x, 2);
    P.fly_half_up(x);
  };
  P.fly_half_up = x => {
    M[Y + x] -= M[SPEED + x];
    if (M[Y + x] < 0x32 || M[XH + x] !== 0 || M[X + x] >= 0xAC) P.remove_actor(x);
  };

  // --- traffic
  P.start_green_car = x => P.start_traffic_car(x, 0x1F, 5);
  P.start_orange_racer = x => P.start_traffic_car(x, 0x20, 8);
  P.start_blue_racer = x => P.start_traffic_car(x, 0x20, 6);
  P.start_orange_car = x => P.start_traffic_car(x, 0x1F, 8);
  P.start_traffic_car = (x, shape, colour) => {
    M[SHAPE + x] = shape; M[COLOUR + x] = colour;
    M[FRAME + x] = 4; M[TYPE + x] = 6; M[SPEED + x] = 0;
    P.run_traffic_car(x);
  };
  // how a vehicle drives: how much faster than the player it wants to go, its top speed, and how often
  // it thinks of turning, in steps and in chances. null leaves what the vehicle before it had
  const drives = (margin, top, steps, chance) => {
    if (margin !== null) { M[N.chase_margin] = margin; M[N.top_speed_operand] = top; }
    M[N.swerve_step_mask] = steps;
    if (chance !== null) M[N.swerve_chance_mask] = chance;
  };
  P.run_traffic_car = x => { drives(4, 0x0A, 7, 0x1F); P.drive_vehicle(x); };
  P.drive_vehicle = x => {
    if (P.find_ground(x)) {
      if (under(0x2A) & 0x80 && under(0x7A) & 0x80) { M[FRAME + x] = 7; M[TYPE + x] = 0x2F; return; }
      if (under(0x2C) !== 0 || under(0x7C) !== 0) M[SPEED + x] = 1;
      else if (under(0x28) !== 0 || under(0x78) !== 0) M[SPEED + x] = 0x81;
      else if (!(M[N.step_count] & M[N.swerve_step_mask]) && !(P.random_byte() & M[N.swerve_chance_mask])) {
        // towards the player's side
        M[SPEED + x] = M[X] === M[X + x] ? 0 : M[X] > M[X + x] ? 0x81 : 1;
      }
    }
    if (M[SPEED + x] !== 0) {
      if (M[SPEED + x] & 0x80) P.move_actor_right(x, 1); else P.move_actor_left(x, 1);
      if (!(P.random_byte() & 0x3F)) M[SPEED + x] = 0;
    }
    if (M[N.speed_step_load] === 0x60) return;         // a fast car's RTS: it chooses its own speed
    P.keep_near_player(x);
    P.move_by_own_speed(x);
  };
  P.keep_near_player = x => {
    if (M[N.step_count] & 0x0F) return;
    const speed = M[FRAME + x], wanted = M[N.work_1] + M[N.chase_margin] & 255;
    if (wanted === speed) return;
    if (wanted < speed) { if (speed !== 0) M[FRAME + x] = speed - 2; return; }
    if (M[Y] - M[Y + x] >= 0x32) return;
    const faster = speed + 2 & 255;
    if (faster < M[N.top_speed_operand]) M[FRAME + x] = faster;
  };
  P.move_by_own_speed = x => { M[Y + x] += M[N.work_1] - M[FRAME + x]; if (M[Y + x] < 0x28) P.remove_actor(x); };

  P.run_big_explosion = x => P.explode(x, 6);
  P.run_explosion = x => P.explode(x, 0);
  P.explode = (x, pictures) => {
    M[PT] = pictures;
    if (!(M[N.step_count] & 2)) {
      if (M[FRAME + x] === 5 && M[TYPE + x] === 0x0B) P.show_points(x, 0x27);
      if (--M[FRAME + x] & 0x80) { P.remove_actor(x); return; }
    }
    P.stand(x, M[N.explosion_pictures + (M[PT] + M[FRAME + x] & 255)], 2);
  };

  // --- frogs
  P.start_frog = x => { M[COLOUR + x] = 8; M[FRAME + x] = 4; M[TYPE + x]++; M[SPEED + x] = 0; M[TIMER + x] = 0; P.run_frog(x); };
  P.run_frog = x => {
    if (!(M[N.step_count] & 1) && (++M[TIMER + x] & 255) === 6) M[TIMER + x] = 0;
    M[SHAPE + x] = M[N.frog_pictures + M[TIMER + x]];
    drives(0, 0x0A, 1, null);
    P.drive_vehicle(x);
    if ((M[Y] + 0x28 & 255) >= M[Y + x]) return;
    M[TIMER + x] = 0x10; M[SHAPE + x] = 0x29; M[TYPE + x] = 0x14;
  };
  P.catch_frog = x => {
    const there = M[N.frogs_on_car];
    if (there === 3) { P.drop_frog(x); return; }
    M[TIMER + x] = there;
    M[N.frogs_on_car]++;
    M[SHAPE + x] = 0x2A;
    M[TYPE + x]++;
    M[N.shake_count] = 0; M[N.last_shake_direction] = 0; M[N.shake_steps] = 0;
    P.ride_frog(x);
  };
  P.ride_frog = x => {
    if (M[N.protection_steps] !== 0) { M[N.frogs_on_car]--; M[FRAME + x] = 5; M[TYPE + x] = 0x0B; return; }
    M[X + x] = M[N.frog_places + M[TIMER + x]] + M[X];
    M[Y + x] = M[Y] + 0x24;
  };
  P.drop_frog = x => { M[TYPE + x] = 0x13; P.run_loose_frog(x); };
  P.run_loose_frog = x => { M[SHAPE + x] = 0x29; M[Y + x] += 2; if (M[Y + x] < 0x28) P.remove_actor(x); };
  P.leap_frog = x => {
    if (--M[TIMER + x] === 0) { P.drop_frog(x); return; }
    if ((M[Y] + 0x24 & 255) < M[Y + x]) M[Y + x] -= 2;
    if (M[X + x] < M[X]) M[X + x]++; else if (M[X + x] > M[X]) M[X + x]--;
  };
  P.shake_frogs_off = () => { for (let x = 9; x > 0; x--) if (M[TYPE + x] === 0x12) M[TYPE + x] = 0x13; M[N.frogs_on_car] = 0; };

  // --- the large truck
  P.start_juggernaut = x => {
    for (let y = 9; y > 0; y--) if (M[TYPE + y] === 0x16) { P.remove_actor(x); return; }
    M[TYPE + x] = 0x16; M[COLOUR + x] = 6; M[SHAPE + x] = 0x2B; M[TIMER + x] = 0x30; M[FRAME + x] = 0; M[SPEED + x] = 4;
    P.run_juggernaut(x);
  };
  P.run_juggernaut = x => {
    const own = M[SPEED + x], player = M[N.work_1];
    if (M[N.road_row_low] < 0x20) { if (own !== 0) M[SPEED + x]--; }
    else if (M[Y + x] >= 0x80) M[SPEED + x] = player >= 0x0A ? 0x0A : player >= 6 ? player : own >= 8 ? own : own + 2;
    M[Y + x] += player - M[SPEED + x];
    if (M[Y + x] < 0x0A) { P.remove_actor(x); return; }
    if (--M[TIMER + x] === 0) { M[TIMER + x] = 0x30; M[FRAME + x] ^= 0xFF; }
    if (M[FRAME + x] & 0x80) P.move_actor_left(x, 1); else P.move_actor_right(x, 1);
  };

  // --- flags and fuel
  P.watch_flag_gate = x => { P.check_flag_passed(x); P.run_flag_gate(x); };
  P.run_flag_gate = x => P.show_flag(x, 0x3C);
  P.watch_flag = x => { P.check_flag_passed(x); P.run_flag(x); };
  P.run_flag = x => P.show_flag(x, 0x38);
  P.show_flag = (x, pictures) => {
    M[PT] = pictures;
    if (!(M[N.step_count] & 3)) M[FRAME + x]++;
    P.stand(x, (M[Y + x] < 0xC0 ? M[FRAME + x] & 3 : 1) + pictures, 2);
  };
  P.check_flag_passed = x => {
    if (M[XH + x] !== 0 || M[X] < M[X + x] || M[Y + x] < 0xC0) return;
    P.show_points(x, 0x25);
    M[TYPE + x]++;
  };
  P.run_fuel_can = x => P.stand(x, 0x41, 8);
  P.take_fuel_can = x => {
    P.show_points(x, 0x26);
    const lights = M[N.fuel_can_lights];
    P.colour(0x39 + lights, 0x0F);
    if (lights + 1 !== 6) { M[N.fuel_can_lights] = lights + 1; P.remove_actor(x); return; }
    M[TYPE + x]++;
    M[Y + x] = 0; M[N.fuel_can_lights] = 0; M[TIMER + x] = 0x0A;
    effect(0x0B);
  };
  P.fill_tank = x => {
    if (M[N.step_count] & 3) return;
    if (--M[TIMER + x] === 0) { P.remove_actor(x); return; }
    for (let y = 5; y >= 0; y--) P.colour(0x39 + y, P.io.colourRead(0x39 + y) ^ 0x77);
    P.add_fuel(2);
  };
  P.add_fuel = more => { const fuel = more + M[N.fuel_left] & 255; M[N.fuel_left] = fuel >= 0x21 ? 0x20 : fuel; };

  // --- the saucer and its capsules
  P.run_saucer = x => {
    if (!(--M[TIMER + x] & 3)) M[SPEED + x]--;
    P.move_actor_left(x, 3);
    M[Y + x] -= M[SPEED + x];
    if (M[Y + x] < 0x28 || M[XH + x] !== 0) { P.remove_actor(x); return; }
    if (M[SPEED + x] !== 0 || (M[TIMER + x] & 3) !== 1) return;
    if (!P.find_ground(x) || under(0x2C) & 0x80) return;
    M[N.saved_actor] = x;
    M[PT] = M[X + x]; M[PT + 1] = M[Y + x] + 0x0A;
    if (M[N.saucer_drops + M[N.saucer_drop_number]] === 0) x = P.drop_capsule(x, 0x1F, 0x81);
    else { x = P.drop_capsule(x, 0x20, 0); x = P.drop_capsule(x, 0x21, 0x81); }
    P.drop_capsule(x, 0x1F, 1);
    M[N.saucer_drop_number] = M[N.saucer_drop_number] + 1 & 7;
  };
  P.drop_capsule = (from, type, way) => {
    const x = P.find_other_free_slot(from);
    M[TYPE + x] = type; M[SPEED + x] = way;
    M[COLOUR + x] = M[N.capsule_colours_base + type]; M[SHAPE + x] = type + 0x24;
    M[X + x] = M[PT]; M[Y + x] = M[PT + 1]; M[XH + x] = 0;
    return x;
  };
  P.run_capsule = x => {
    if ((++M[Y + x] & 255) === 0) { P.remove_actor(x); return; }
    const way = M[SPEED + x];
    if (!(M[N.step_count] & 1) || way === 0) return;
    if (way & 0x80) P.move_actor_right(x, way & 0x7F); else P.move_actor_left(x, way);
  };
  P.give_fuel_and_remove = (x, fuel) => { P.add_fuel(fuel); P.remove_actor(x); };
  P.take_e_capsule = x => P.give_fuel_and_remove(x, 3);
  P.take_b_capsule = x => { M[N.protection_steps] = 0x64; P.remove_actor(x); };
  P.take_p_capsule = x => { M[N.saved_actor] = x; P.add_score(0x1F); P.remove_actor(x); };

  // --- the points that float up from the car
  P.show_points = (x, kind) => {
    M[N.saved_actor] = x;
    if (!(P.random_byte() & 0x7F)) kind = 0x28;
    const y = P.find_other_free_slot(x);
    M[TYPE + y] = kind;
    M[COLOUR + y] = M[N.show_points_end + kind]; M[SHAPE + y] = M[N.bonus_bag_sound + kind];
    M[TIMER + y] = 4; M[X + y] = 0x56; M[Y + y] = 0xA4; M[XH + y] = 0;
  };
  P.run_bonus_bag = x => { effect(0x0E); P.run_points(x); };
  P.run_points = x => {
    M[X + x] = 0x56; M[Y + x]--;
    if (--M[TIMER + x] !== 0) return;
    M[N.saved_actor] = x;
    P.add_score(M[N.points_scores_base + M[TYPE + x]]);
    P.remove_actor(x);
  };
  P.run_e_pod = x => P.stand(x, 0x4D, 6);
  P.run_balloon_pod = x => {
    M[COLOUR + x] = 6; M[SHAPE + x] = 0x4E;
    const road = M[N.work_1], by = road < 6 ? road : 4;
    M[N.work_2] = by;
    P.move_down(x, 6 - by);
  };
  P.take_e_pod = x => { effect(9); P.show_points(x, 0x26); P.give_fuel_and_remove(x, 2); };

  // --- what stands on the road, and the boulders
  P.run_jump_ramp = x => P.stand(x, 0x4F, 6);
  P.run_sign_ahead = x => P.stand(x, 0x50, 6);
  P.run_sign_left = x => P.stand(x, 0x51, 6);
  P.run_sign_right = x => P.stand(x, 0x52, 6);
  P.run_boulder_stack = x => P.stand(x, 0x53, 0x0B);
  P.run_rubble = x => P.stand(x, 0x5D, 6);
  P.run_debris = x => P.stand(x, 0x60, 5);
  const freeSlot = () => { for (let y = 9; y > 0; y--) if (M[TYPE + y] & 0x80) return y; return 0; };
  P.throw_boulders = x => {
    if (M[N.road_row_low] < 0x4D) { P.remove_actor(x); return; }
    if (P.random_byte() & 3) return;
    const y = freeSlot();
    if (y === 0) return;
    M[X + y] = M[X + x]; M[XH + y] = M[XH + x]; M[Y + y] = 0x64;
    M[FRAME + y] = 0; M[SPEED + y] = 5; M[COLOUR + y] = 0x0C; M[SHAPE + y] = 0x54;
    if (!(P.random_byte() & 1)) { M[TYPE + y] = 0x36; return; }
    M[N.saved_actor] = x;
    P.move_actor_left(y, 0x64);
    M[TYPE + y] = 0x38;
  };
  P.boulder_up_right = x => { P.move_actor_right(x, 2); P.boulder_rise(x); };
  P.boulder_up_left = x => { P.move_actor_left(x, 2); P.boulder_rise(x); };
  P.boulder_rise = x => {
    M[Y + x] -= M[SPEED + x];
    if (!(M[N.step_count] & 3) && --M[SPEED + x] === 0) M[TYPE + x]++;
    P.turn_boulder(x);
  };
  P.turn_boulder = x => {
    if (!(M[N.step_count] & 1) && (++M[FRAME + x] & 255) === 3) M[FRAME + x] = 0;
    M[SHAPE + x] = M[FRAME + x] + 0x54;
  };
  P.boulder_down_right = x => { P.move_actor_right(x, 2); P.boulder_fall(x); };
  P.boulder_down_left = x => { P.move_actor_left(x, 2); P.boulder_fall(x); };
  P.boulder_fall = x => {
    M[Y + x] += M[SPEED + x];
    if (!(M[N.step_count] & 3) && (++M[SPEED + x] & 255) === 7) { M[TYPE + x] = 0x3A; M[FRAME + x] = 5; return; }
    P.turn_boulder(x);
  };

  // --- the machines of the later stages
  P.start_spider_car = x => { M[SHAPE + x] = 0x57; M[COLOUR + x] = 4; M[TYPE + x]++; M[FRAME + x] = 4; M[SPEED + x] = 0; P.run_spider_car(x); };
  P.run_spider_car = x => { if (!(P.random_byte() & 0x0F)) M[SHAPE + x] = 0x57 + (M[N.step_count] & 1); P.run_traffic_car(x); };
  P.start_fast_car = x => {
    M[SHAPE + x] = 0x59; M[COLOUR + x] = 6; M[TYPE + x]++;
    M[FRAME + x] = M[N.work_1] + 2; M[SPEED + x] = 0; M[TIMER + x] = 0; M[Y + x] = 0xFA;
    P.run_fast_car(x);
  };
  P.run_fast_car = x => {
    if (!(M[N.step_count] & 0x0F) && !(P.random_byte() & 1)) M[TIMER + x] ^= 1;
    M[N.speed_step_load] = 0x60;
    drives(null, null, 3, null);
    P.drive_vehicle(x);
    M[N.speed_step_load] = 0xA5;
    const speed = M[FRAME + x];
    if (M[TIMER + x] === 0) { if (speed < 0x10) M[FRAME + x] = speed + 2; } else if (speed >= 6) M[FRAME + x] = speed - 2;
    P.move_by_own_speed(x);
  };
  P.start_spinner = x => { M[SHAPE + x] = 0x5A; M[COLOUR + x] = 0x0E; M[TYPE + x]++; M[FRAME + x] = 4; M[SPEED + x] = 0; M[TIMER + x] = 0; P.run_spinner(x); };
  P.run_spinner = x => {
    if (!(M[N.step_count] & 3)) M[TIMER + x] = M[TIMER + x] + 1 & 3;
    M[SHAPE + x] = M[N.spinner_pictures + M[TIMER + x]];
    P.run_traffic_car(x);
  };
  P.start_launcher = x => { M[TIMER + x] = 0x14; M[FRAME + x] = 1; M[TYPE + x]++; P.run_launcher(x); };
  P.run_launcher = x => {
    if (M[N.road_row_low] < 0x76) { P.remove_actor(x); return; }
    if (--M[TIMER + x] !== 0) return;
    M[TIMER + x] = 0x18;
    M[N.saved_actor] = x;
    let taken = 0, y = 9;
    for (let i = 9; i > 0; i--) if (!(M[TYPE + i] & 0x80) && ++taken === 5) return;
    while (!(M[TYPE + y] & 0x80)) if (--y < 0) return;
    M[X + y] = M[X + x]; M[XH + y] = M[XH + x]; M[Y + y] = 0xFA; M[COLOUR + y] = 0x0B; M[SHAPE + y] = 0x5E;
    M[FRAME + x] ^= 1;
    if (M[FRAME + x] === 0) { M[TYPE + y] = 0x44; return; }
    P.move_actor_right(y, 0x80);
    M[TYPE + y] = 0x47;
  };
  P.rise_disc = x => { M[Y + x] -= 8; if (M[Y + x] >= 0x5A) return; M[SHAPE + x]++; M[TIMER + x] = 0x18; M[TYPE + x]++; };
  P.open_craft_right = x => { P.move_actor_right(x, 2); if (--M[TIMER + x] === 0) M[TYPE + x]++; };
  P.open_craft_left = x => { P.move_actor_left(x, 2); if (--M[TIMER + x] === 0) M[TYPE + x]++; };
  // a row of four cars in slots 2 to 5, whatever was there
  P.make_convoy = x => {
    M[TYPE + x] = 0xFF;
    for (let i = 0; i < 4; i++) {
      const y = 2 + i;
      M[TYPE + y] = 0x4C; M[SPEED + y] = 0; M[Y + y] = 0x15 * i; M[SHAPE + y] = i === 0 ? 0x61 : 0x62;
      M[COLOUR + y] = i === 0 ? 2 : 6; M[TIMER + y] = 0x30; M[FRAME + y] = 0x1F + i;
    }
    for (let i = 0; i < 4; i++) { M[N.build_count] = i; M[X + 2 + i] = M[X + x]; M[XH + 2 + i] = M[XH + x]; P.move_actor_left(x, 2); }
  };
  P.run_convoy_car = x => {
    if (M[N.road_row_low] < 0x8C || M[TIMER + x] !== 0) {
      M[Y + x] += 2;
      if (M[Y + x] >= 0xFA) { P.remove_actor(x); return; }
      M[TIMER + x]--;
    }
    if (--M[FRAME + x] === 0) { M[FRAME + x] = 0x22; M[SPEED + x] ^= 0xFF; }
    if (M[SPEED + x] !== 0) P.move_actor_left(x, 2); else P.move_actor_right(x, 2);
  };
  P.start_crab = x => { M[COLOUR + x] = 6; M[SHAPE + x] = 0x63; M[FRAME + x] = 4; M[SPEED + x] = 0; M[TYPE + x]++; P.run_crab(x); };
  P.run_crab = x => { drives(4, 0x0A, 3, 0x1F); P.drive_vehicle(x); };
  P.run_falling_truck = x => { if (M[Y + x] < 0x80) M[Y + x] += 3; else P.move_down_truck(x); };
  P.move_down_truck = x => { const y = M[Y + x] + 8; M[Y + x] = y; if (y > 255) P.remove_actor(x); };
  P.start_mine_dropper = x => {
    M[TYPE + x]++; M[COLOUR + x] = 0x0E; M[SHAPE + x] = 0x65; M[FRAME + x] = 0x32; M[SPEED + x] = 0x32; M[TIMER + x] = 0x14;
    P.run_mine_dropper(x);
  };
  P.run_mine_dropper = x => {
    if (M[N.road_row_low] < 0x55) { P.move_with_road(x); return; }
    if (M[Y + x] < 0x50) M[Y + x] += 4;
    if (--M[FRAME + x] === 0) { M[FRAME + x] = 0x32; M[SPEED + x] ^= 0xFF; }
    if (--M[TIMER + x] === 0) {
      M[TIMER + x] = 0x0A;
      const y = freeSlot();
      if (y !== 0) {
        M[TYPE + y] = 0x52; M[COLOUR + y] = 6; M[SHAPE + y] = 0x66; M[XH + y] = 0; M[FRAME + y] = 0;
        M[X + y] = M[X + x] + 6; M[Y + y] = M[Y + x] + 0x42;
      }
    }
    if (M[SPEED + x] & 0x80) P.move_actor_left(x, 1); else P.move_actor_right(x, 1);
  };
  P.run_mine = x => {
    if (!(M[N.step_count] & 1)) M[SPEED + x]++;
    M[SHAPE + x] = (M[SPEED + x] & 3) + 0x66;
    P.move_down_truck(x);
  };

  // the routine of each type, as actor_handlers_low and actor_handlers_high name them
  P.ACTORS = `drive_player player_enter countdown_number run_carrier start_barrier run_barrier run_traffic_car start_orange_car
    start_blue_racer start_orange_racer start_green_car run_explosion split_barrier run_left_half run_right_half start_frog
    run_frog catch_frog ride_frog run_loose_frog leap_frog start_juggernaut run_juggernaut watch_flag
    run_flag watch_flag_gate run_flag_gate run_fuel_can take_fuel_can fill_tank run_saucer run_capsule
    run_capsule run_capsule take_e_capsule take_b_capsule take_p_capsule run_points run_points run_points
    run_bonus_bag run_rival crash_rival run_e_pod run_balloon_pod take_e_pod take_e_pod run_big_explosion
    run_jump_ramp run_sign_ahead run_sign_left run_sign_right run_boulder_stack throw_boulders boulder_up_right boulder_down_right
    boulder_up_left boulder_down_left run_explosion start_spider_car run_spider_car start_fast_car run_fast_car start_spinner
    run_spinner run_rubble start_launcher run_launcher rise_disc open_craft_right move_with_road rise_disc
    open_craft_left move_with_road run_debris make_convoy run_convoy_car start_crab run_crab run_falling_truck
    start_mine_dropper run_mine_dropper run_mine`.trim().split(/\s+/).map(name => x => P[name](x));
};
})(typeof window !== 'undefined' ? window : globalThis);
