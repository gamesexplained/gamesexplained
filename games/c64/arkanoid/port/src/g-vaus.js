// The Vaus: the four controls that move it, its shapes and its size, the laser, the capsules and
// the exit a break capsule opens.
(function (root) {
'use strict';
const N = root.ArkanoidNames;
root.ArkanoidGroups.vaus = function (P) {
  const M = P.M, io = P.io;
  const pair = s => { M[N.slot_shapes] = s; M[N.slot_shape_1] = s + 1; };

  // ---- the controls
  P.read_input_move_vaus = () => {
    if (M[N.exiting]) return;
    if (M[N.input_device] === 3) {
      const [fire, x] = P.read_paddle();
      M[N.fire_now] = fire; M[N.vaus_x] = x;
    } else {
      // a step to the left, 0 to 127, or to the right, -1 to -128
      const [fire, step] = P[['read_neos_mouse', 'read_joystick', 'read_keyboard'][M[N.input_device]]]();
      M[N.fire_now] = fire;
      M[N.vaus_x] = Math.max(0, Math.min(255, M[N.vaus_x] - (step << 24 >> 24)));
    }
    P.place_vaus();
  };
  // the paddle's reading turned round, halfway from where the Vaus was
  P.read_paddle = () => {
    io.ciaWrite(0, 0x5F);
    const p = M[N.current_player], fire = (io.ciaRead(1) ^ 0xFF) & M[N.paddle_fire_bits + p] ? 1 : 0;
    M[N.fire_now] = fire;
    return [fire, ((io.sidRead(0x19 + p) ^ 0xFF) + M[N.vaus_x]) >> 1];
  };
  P.read_joystick = () => {
    const y = M[N.two_devices] && M[N.current_player] ? 0 : 1;
    M[N.ctrl_bits] = (io.ciaRead(y) & 0x1F) ^ 0x1F;
    return P.joystick_step(y);
  };
  P.read_keyboard = () => {
    M[N.ctrl_bits] = 0;
    if (P.key_held(0x0F)) M[N.ctrl_bits] = 4;
    if (P.key_held(0x34)) M[N.ctrl_bits] |= 8;
    return P.joystick_step(1);
  };
  // twice the ball's speed and one, and never less than four; both ways at once are none
  P.joystick_step = y => {
    const way = M[N.ctrl_bits] & 0x0C, step = 2 * (M[N.ball_speed] ? M[N.ball_speed] + 1 : 2);
    return [io.ciaRead(y) & 0x10 ? 0 : 1, way === 4 ? step & 255 : way === 8 ? -step & 255 : 0];
  };
  P.key_held = (k, y = 0) => {
    M[N.key_y_save] = y;
    const col = M[N.key_col_mask + (k & 7)];
    io.ciaWrite(0, M[N.key_row_select + (k >> 3)]);
    let held = !(io.ciaRead(1) & col);
    if (held) { io.ciaWrite(0, 0xFF); held = !!(io.ciaRead(1) & col); }     // and not a stick's switch
    io.ciaWrite(0, 0x7F); io.ciaWrite(1, 0xFF);
    return held;
  };
  // The mouse hands over four nibbles, one each time its strobe turns. Its first movement goes to
  // X, which is the port's number too (the TAX at $FE86), so what follows reaches another register.
  P.read_neos_mouse = () => {
    let x = M[N.current_player] && M[N.two_devices] ? 0 : 1;
    const rd = () => io.read(0xDC00 + x), wr = v => io.write(0xDC00 + x, v);
    io.write(0xDC02 + x, 0x10);
    wr(rd() & 0x2F | M[N.mouse_port_bits + x]);
    M[N.mouse_nibble] = rd() << 4;
    wr(rd() | 0x10);
    const across = rd() & 15 | M[N.mouse_nibble];
    x = across;
    wr(rd() & 0xEF);
    M[N.mouse_nibble] = rd() << 4;
    wr(rd() | 0x10);
    rd();
    wr(0); io.write(0xDC02 + x, 0);
    return [io.sidRead(0x19) === 0xFF ? 1 : 0, across];
  };

  // ---- the Vaus kept between the walls, and its two sprites set
  P.place_vaus = () => {
    const s = M[N.vaus_stretch];
    let v = M[N.vaus_x];
    M[N.vaus_overhang] = 0; M[0x1500 | M[N.place_vaus_stx_lo]] = 0;
    if (v - s < 0x20) M[N.vaus_overhang] = v - s - 0x20;
    let past = v + s > 255;
    if (!past && v + s >= 0xDB) { M[N.vaus_at_wall] = 1; past = true; }
    if (past) M[N.vaus_overhang] = v + s - 0xDB - (v + s > 255 ? 0 : 1);
    if (M[N.vaus_overhang]) {
      const x = v - M[N.vaus_overhang] - s & 255;
      M[N.obj_x] = x; M[N.vaus_right_x] = x + 2 * s;
      v = x + s; M[N.vaus_x] = v;
    } else { M[N.obj_x] = v - s; v += s; M[N.vaus_right_x] = v; }
    P.c = v > 255 ? 1 : 0;
    M[N.place_vaus_stx_lo] = 0x15;
  };
  P.vaus_shapes_restore = () => M.copyWithin(N.spr_frame_work, N.spr_frame_master, N.spr_frame_master + 0x80);
  P.vaus_shapes_clear = () => {
    M.fill(0, N.spr_frame_work, N.spr_frame_work + 0x80);
    for (let y = 0x0F; y >= 0; y--) M[N.chars_gate_left + y] = M[N.chars_gate_right + y] = M[N.gate_rows + y];
  };
  P.vaus_appear = function* () {
    for (let y = 5; ;) {
      yield* P.wait_tick();
      const f = P.rb(N.frame_counter) & 4;
      if (f === M[N.anim_tick]) continue;
      M[N.anim_tick] = f;
      const s = M[N.vaus_appear_frames + y];
      if (!s) return;
      pair(s); y--;
    }
  };
  // into the laser's shape, and back out of it
  const morph = frames => {
    const y = M[N.laser_morph], f = P.rb(N.frame_counter) & 2;
    if (f === M[N.anim_tick]) return;
    M[N.anim_tick] = f;
    if (!M[frames + y]) return;
    pair(M[frames + y]); M[N.laser_morph] = y - 1;
  };
  P.laser_on_shape = () => morph(N.laser_on_frames);
  P.laser_off_shape = () => { if (M[N.laser_morph]) morph(N.laser_off_frames); };
  P.vaus_resize = () => {
    const s = M[N.vaus_resize_state];
    if (!s) return;
    if (s & 0x80) {
      if (M[N.vaus_stretch] - 1 < 4) M[N.vaus_resize_state] = 0;
      else { M[N.vaus_stretch]--; M[N.vaus_resize_state]++; }
    } else if (!M[N.laser_morph]) {
      if (M[N.vaus_stretch] + 1 >= 0x0D) M[N.vaus_resize_state] = 0;
      else { M[N.vaus_stretch]++; M[N.vaus_resize_state]++; }
    }
  };

  // ---- the laser
  P.update_lasers = () => {
    if (M[N.laser_power] && M[N.vaus_stretch] === 4) {
      P.laser_on_shape();
      if (!M[N.laser_morph] && M[N.fire_now] !== M[N.fire_prev]) {
        M[N.fire_prev] = M[N.fire_now];
        if (!M[N.fire_now]) P.fire_laser();          // as the button is let go
      }
    }
    for (let x = 1; x >= 0; x--) {
      if (!M[N.laser_active + x]) continue;
      if (M[N.laser_hit + x]) {
        if (++M[N.laser_tick + x] >= 2) {
          M[N.laser_tick + x] = 0;
          if (M[N.slot_shape_2 + x] + 1 >= 0x4A) { P.laser_off(x); continue; }
          M[N.slot_shape_2 + x]++;
        }
        continue;
      }
      const y = M[N.laser_y + x] - 4;
      if (y < 0x3A) { M[N.laser_hit + x] = 1; continue; }
      M[N.laser_y + x] = y;
      P.laser_vs_bricks(x);
      P.laser_vs_enemies(x);
    }
  };
  P.laser_off = x => { M[N.laser_active + x] = 0; M[N.laser_hit + x] = 0; M[N.laser_y + x] = 0; };
  P.laser_vs_enemies = x => {
    for (let y = 2; y >= 0; y--) {
      if (M[N.enemy_state + y] - 1 & 0x80) continue;
      const dy = M[N.laser_y + x] - 0x0C & 255, dx = M[N.laser_x + x] - 0x0C & 255;
      if (dy < M[N.enemy_y + y] || (dy - 4 & 255) >= M[N.enemy_y + y]) continue;
      if (dx >= M[N.enemy_x + y] || (dx + 0x18 & 255) < M[N.enemy_x + y]) continue;
      const cool = P.enemy_destroyed(x, y);
      y = P.y;
      if (!cool) M[N.laser_hit + x] = 1;
    }
  };
  P.laser_vs_bricks = x => { M[N.bits_lo] = 0x1A; P.laser_beam_brick(x); M[N.bits_lo] = 0x0B; P.laser_beam_brick(x); };
  P.laser_beam_brick = x => {
    const ly = M[N.laser_y + x];
    // a shot starts at $E8 and climbs by 4, so none is ever at $3A, where the game would leave from here
    if (ly >= 0xC0 || ly < 0x3B) return;
    P.row_pointers(ly - 0x3B >> 2 & 0xFE);
    const lx = M[N.laser_x + x] - M[N.bits_lo] & 255, y = (lx & 0xF0) / 8 + 0x29;
    if (!(M[P.at(N.scr_ptr, y)] & 0x80)) return;
    M[N.hit_row] = (ly - 0x33 & 255) >> 3; M[N.hit_col] = lx >> 3 & 0xFE;
    P.brick_hit(x, y);
    M[N.laser_hit + x] = 1;
  };
  // the screen's row and colour RAM's beside it: y is twice the row
  P.row_pointers = y => {
    M[N.scr_ptr] = M[N.screen_row_addresses + y]; M[N.col_ptr] = M[N.scr_ptr];
    M[N.scr_ptr_hi] = M[N.screen_row_addresses + 1 + y]; M[N.col_ptr_hi] = (M[N.scr_ptr_hi] & 3) + 0xD8;
  };
  P.fire_laser = () => {
    let x = M[N.laser_active + 1] ? M[N.laser_active] ? -1 : 0 : 1;
    if (x < 0) return;
    M[N.laser_active + x] = 1; M[N.slot_shape_2 + x] = 0x45; M[N.slot_colour_2 + x] = 1;
    M[N.laser_x + x] = M[N.vaus_x] - 4; M[N.laser_y + x] = 0xE8;
    if (P.rb(N.tune_hold) && M[N.tune_hold_kind] === 2) return;
    M[N.tune_hold_kind] = 1; P.store(N.tune_hold, 0x1E);
    P.effect(0x2117);
  };

  // ---- the capsules
  P.capsule_letter = () => {
    const f = P.rb(N.frame_counter) & 4;
    if (f === M[N.capsule_roll_tick]) return;
    M[N.capsule_roll_tick] = f;
    let y = M[N.capsule_roll] - 1;
    if (y & 0x80) y = 7;
    M[N.capsule_roll] = y;
    for (let x = 0; x < 0x1E; x += 3, y = y + 1 & 7) M[0xE541 + x] = M[0xE501 + x] & M[N.capsule_mask + y] | M[N.capsule_letter_now + y];
  };
  P.update_capsule = () => {
    if (!M[N.capsule_type]) return;
    P.capsule_letter();
    if (!onVaus() || M[N.exiting]) {
      const y = M[N.capsule_y] + 1;
      if (y >= 0xFA) P.capsule_clear(); else M[N.capsule_y] = y;
      return;
    }
    M[N.points_pending + 1] = 1;                   // a thousand points
    P.add_score();
    P.cancel_powers();
    const type = M[N.last_capsule] = M[N.capsule_type];
    M[N.capsule_jsr_lo] = M[N.capsule_actions + 2 * type]; M[N.capsule_jsr_hi] = M[N.capsule_actions_hi + 2 * type];
    P[ACTIONS[type]]();
  };
  const ACTIONS = [null, 'capsule_slow', 'capsule_catch', 'capsule_enlarge', 'capsule_disrupt', 'capsule_laser', 'capsule_break', 'capsule_player'];
  function onVaus() {
    const top = M[N.obj_y] + 0x0C & 255;
    if (top < M[N.capsule_y] || (top - 8 & 255) >= M[N.capsule_y]) return false;
    M[N.width_tmp] = M[N.vaus_stretch];
    const a = M[N.vaus_x] + 0x0C, right = (a & 255) + (a >> 8) + M[N.width_tmp] & 255;
    if (right < M[N.capsule_x]) return false;
    M[N.width_tmp] = 2 * M[N.vaus_stretch];
    return (M[N.vaus_x] - M[N.width_tmp] & 255) < M[N.capsule_x];
  }
  P.capsule_clear = () => { M[N.capsule_y] = 0; M[N.capsule_type] = 0; };
  // whatever the last capsule gave is over
  P.cancel_powers = () => {
    if (M[N.laser_power]) M[N.laser_morph] = 8;
    M[N.catch_power] = 0; M[N.laser_power] = 0; M[N.break_state] = 0;
    if (M[N.ball_held]) P.ball_release();
    P.exit_gate_close();
    if (M[N.vaus_stretch] === 0x0C) M[N.vaus_resize_state] = 0x80;
  };
  P.capsule_slow = () => { if (M[N.ball_speed] !== 1) M[N.ball_speed]--; M[N.speed_acc] = 0; P.capsule_clear(); };
  P.capsule_catch = () => { M[N.catch_power] = 1; P.capsule_clear(); };
  P.capsule_enlarge = () => {
    M[N.vaus_resize_state] = 1;
    P.store(N.tune_hold, 0x28); M[N.tune_hold_kind] = 2;
    P.effect(0x20BA);
    P.capsule_clear();
  };
  P.capsule_disrupt = () => {
    const b = M[N.ball_active + 2] ? 2 : M[N.ball_active + 1] ? 1 : 0;
    M[N.x_save] = M[N.ball_x + b]; M[N.width_tmp] = M[N.ball_y + b]; M[N.index_save] = M[N.ball_dy + b];
    for (let x = 2; x >= 0; x--) {
      M[N.ball_cooldown + x] = 0; M[N.ball_dy + x] = M[N.index_save]; M[N.ball_dx + x] = M[N.disrupt_dx + x]; M[N.ball_active + x] = 1;
      M[N.ball_y + x] = M[N.width_tmp]; M[N.ball_x + x] = M[N.x_save];
      M[N.ball_rate_y + x] = 0xFF; M[N.ball_rate_x + x] = M[N.disrupt_angle + x];
      M[N.ball_held + x] = 0;                       // the enemies' timer and the catch power with it
    }
    M[N.ball_speed]++;
    P.capsule_clear();
  };
  P.capsule_laser = () => { M[N.laser_power] = 1; M[N.laser_morph] = 8; M[N.fire_prev] = 0; P.capsule_clear(); };
  P.capsule_break = () => { M[N.break_state] = 1; P.capsule_clear(); };
  P.capsule_player = () => {
    const p = M[N.current_player], [lives] = P.bcdAdd(M[N.lives_p1 + p], 1, 0);
    if (lives) {
      M[N.lives_p1 + p] = lives;
      P.draw_lives(); P.draw_round_numbers();
      P.store(N.tune_hold, 0x28); M[N.tune_hold_kind] = 2;
      P.music_start_tune(0x2F);
    }
    P.capsule_clear();
  };

  // ---- the exit: true when the Vaus is through it and the sound of it over
  P.break_exit = () => {
    const s = M[N.break_state];
    if (!s) { M[N.vaus_at_wall] = 0; return false; }
    if (!(s & 0x80)) {
      M[N.break_state] = 0xFF;
      M.copyWithin(N.chars_exit, N.chars_exit_open, N.chars_exit_open + 0x18);
      for (const a of [0xDB8B, 0xDBB3, 0xDBDB]) P.col(a, 9);
      return false;
    }
    const last = M[N.chars_exit + 0x17];
    M.copyWithin(N.chars_exit + 1, N.chars_exit, N.chars_exit + 0x17);
    M[N.chars_exit] = last;
    if (!M[N.vaus_at_wall]) return false;
    if (!M[N.exiting]) {
      M[N.exiting]++;
      M[N.exit_step] = 0x17; M[N.vaus_stretch] = 4;
      P.store(N.tune_hold, 2); M[N.tune_hold_kind] = 2;
      P.effect(0x222E);
    }
    if (M[N.exit_step] & 0x80) return !P.sound_busy();
    M[N.obj_x]++;
    const right = M[N.vaus_right_x] + 1 & 255;
    if (right) { M[N.vaus_right_x] = right; if (right < 0xE0) return false; }
    // a column of the shape wiped, the right half's first
    M[N.wipe_rows] = 0x0A;
    const bit = M[N.bit_masks_fc91 + (M[N.exit_step] & 7)], at = M[N.exit_step] >> 3;
    if (M[0xE5C3] !== 0xFF) {
      for (let y = at; M[N.wipe_rows]; y += 3, M[N.wipe_rows]--) M[N.spr_frame_work_r + y] |= bit;
      if (--M[N.exit_step] & 0x80) M[N.exit_step] = 8;
      return false;
    }
    for (let y = at; M[N.wipe_rows]; y += 3, M[N.wipe_rows]--) M[N.spr_frame_work + y] |= bit;
    if (M[N.exit_step] & 0x80 || --M[N.exit_step] & 0x80) return !P.sound_busy();
    return false;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
