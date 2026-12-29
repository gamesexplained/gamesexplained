// The enemies: they come in by the gate, look round them, steer about the bricks and go for the
// Vaus. Doh's shots and the escape's sprites move and animate by the same two routines.
(function (root) {
'use strict';
const N = root.ArkanoidNames;
root.ArkanoidGroups.enemies = function (P) {
  const M = P.M;
  const neg = a => { M[a] = -M[a]; };
  const up = v => v & 0x80;
  const live = y => M[N.enemy_state + y] !== 0 && !up(M[N.enemy_state + y]);

  P.update_enemies = () => {
    const a = M[N.doh_shot_acc] + 0xA1;             // 161 frames in 256
    M[N.doh_shot_acc] = a;
    if (a < 256) return;
    for (let x = 2; x >= 0; x--) {
      if (live(x)) { P.enemy_probe(x); P.enemy_steer_v(x); P.enemy_steer(x); P.move_object(x); }
      else if (!M[N.enemy_state + x]) P.enemy_enter(x);
      P.animate_object(x);
    }
  };
  // Not in play: the timer, then the gate, then down through it
  P.enemy_enter = x => {
    if (!M[N.enemy_entry + x]) {
      if (++M[N.enemy_spawn_timer] < 0xC0) return;
      M[N.enemy_spawn_timer] = 0;
      M[N.enemy_y + x] = 0x1E; M[N.enemy_x + x] = M[N.gate_side] ? 0xAF : 0x47;
      const kind = P.round() & 3;
      M[N.enemy_anim + x] = M[N.enemy_anim_start + kind]; M[N.slot_colour_8 + x] = M[N.enemy_colour + kind];
      M[N.enemy_anim_delay + x] = M[N.enemy_anim_speed + kind]; M[N.enemy_entry + x] = 1;
    }
    if (!up(M[N.enemy_entry + x])) {
      if (M[N.gate_side] || M[N.gate_moving]) return;
      if (!M[N.gate_open]) { M[N.gate_moving] = 1; return; }
      M[N.enemy_entry + x] = 0x80;
    }
    if (++M[N.enemy_y + x] < 0x38) return;
    M[N.gate_moving] = 1; M[N.enemy_state + x] = 1;
    M[N.enemy_dy + x] = 1; M[N.enemy_dx + x] = 0; M[N.enemy_rate_x + x] = 0; M[N.enemy_rate_y + x] = 0xFF; M[N.enemy_last_dy + x] = 1;
    M[N.enemy_last_dx + x] = M[N.enemy_x + x] < M[N.vaus_x] ? 1 : 0xFF;
    M[N.enemy_entry + x] = 0;
  };
  P.update_gate = () => {
    if (!M[N.gate_moving]) return;
    if (++M[N.gate_timer] < 6) return;
    M[N.gate_timer] = 0;
    let s;
    if (M[N.gate_open]) {
      s = M[N.gate_stage] + 1;
      if (s === 4) { M[N.gate_moving] = 0; M[N.gate_open] = 0; return; }
      M[N.gate_stage] = s;
    } else {
      s = M[N.gate_stage] - 1;
      if (s < 0) { M[N.gate_moving] = 0; M[N.gate_open] = 1; return; }
      M[N.gate_stage] = s;
    }
    // four rows from the top and four from the bottom: as many as the stage shown, the rest blank
    for (let y = 3; y >= 0; y--) for (const k of [y, 7 - y]) {
      const shown = s === 3 || y < s;
      M[N.chars_gate_left + k] = shown ? M[N.gate_rows + k] : 0; M[N.chars_gate_left + 8 + k] = shown ? M[N.gate_rows_right + k] : 0;
    }
  };

  // ---- what is round it: bit 7 set where a brick is
  P.enemy_probe = x => {
    const y = M[N.enemy_y + x], ex = M[N.enemy_x + x];
    M[N.enemy_y_tmp] = y;
    if (y < 0x31) return;
    P.row_pointers(y - 0x31 >> 2 & 0xFE);
    const col = M[N.enemy_col_tmp] = (ex - 0x14 & 255) >> 3, s = k => P.peek(P.at(N.scr_ptr, k));
    M[N.enemy_block_up + x] = s(col) | s(col + 1);
    P.row_pointers(y - 0x30 >> 2 & 0xFE);
    M[N.enemy_block_down + x] = s(col + 0x50) | s(col + 0x51);
    const left = (ex - 0x15 & 255) >> 3, right = (ex - 4 & 255) >> 3;
    M[N.enemy_block_left + x] = s(left) | s(left + 0x28);
    M[N.enemy_block_right + x] = s(right) | s(right + 0x28);
    if (M[N.tamper_flag]) P.wipe_memory();
  };
  // no code the game runs sets tamper_flag: the wipe behind it is not ported
  P.wipe_memory = () => { throw new Error('the protection\'s wipe'); };

  const upDown = (x, dy) => {                       // turned to go up or down only, the way across kept
    M[N.enemy_last_dx + x] = M[N.enemy_dx + x]; M[N.enemy_dy + x] = dy;
    M[N.enemy_dx + x] = 0; M[N.enemy_rate_x + x] = 0; M[N.enemy_rate_y + x] = 0xFF;
  };
  const sideways = (x, back) => {                   // and to go across only
    M[N.enemy_last_dy + x] = M[N.enemy_dy + x]; M[N.enemy_dx + x] = back ? -M[N.enemy_last_dx + x] : M[N.enemy_last_dx + x];
    M[N.enemy_dy + x] = 0; M[N.enemy_rate_y + x] = 0; M[N.enemy_rate_x + x] = 0xFF;
  };
  P.enemy_steer_v = x => {
    const above = up(M[N.enemy_block_up + x]), below = up(M[N.enemy_block_down + x]), right = up(M[N.enemy_block_right + x]), left = up(M[N.enemy_block_left + x]);
    const dy = M[N.enemy_dy + x], dx = M[N.enemy_dx + x];
    if (!dy) {
      if (!(up(dx) ? left : right)) return;
      if (up(M[N.enemy_last_dy + x]) ? !above : below) { if (above) neg(N.enemy_dx + x); else upDown(x, 0xFF); }
      else if (below) neg(N.enemy_dx + x); else upDown(x, 1);
      return;
    }
    if (!(up(dy) ? above : below) && (!dx || !(up(dx) ? left : right))) return;
    const back = up(M[N.enemy_last_dx + x]), on = back ? left : right, other = back ? right : left;
    if (!on) sideways(x, false); else if (!other) sideways(x, true); else neg(N.enemy_dy + x);
  };
  P.enemy_steer = x => {
    const y = M[N.enemy_y + x];
    if (y === 0xB8) {
      if (!M[N.enemy_homed + x]) { P.aim_at_vaus(x); M[N.enemy_homed + x] = 1; }
      return;
    }
    if (y > 0xB8) { M[N.enemy_homed + x] = 0; return; }
    const f = P.rb(N.frame_counter);
    if (f & 0x3F) {
      if (f >= 0x10) return;
      if (!up(M[N.enemy_block_down + x])) {
        if (!up(M[N.enemy_dy + x])) { M[N.enemy_dy + x] = 1; M[N.enemy_rate_y + x] = 0xFF; M[N.enemy_dx + x] = 0; }
        return;
      }
    }
    if (!M[N.enemy_dy + x]) { P.enemy_try_down(x); return; }
    const right = up(M[N.enemy_block_right + x]), left = up(M[N.enemy_block_left + x]);
    if (!M[N.enemy_dx + x]) {
      M[N.enemy_rate_x + x] = 0x80;
      const back = M[N.obj_x] >= M[N.enemy_x + x];   // away from the Vaus
      if (back ? left : right) return;
      M[N.enemy_dx + x] = M[N.enemy_last_dx + x] = back ? 0xFF : 1;
      return;
    }
    if (!up(M[N.enemy_dy + x]) && !up(M[N.enemy_block_up + x])) { neg(N.enemy_dy + x); return; }
    if (!(up(M[N.enemy_dx + x]) ? left : right)) neg(N.enemy_dx + x);
  };
  P.enemy_try_down = x => {
    if (up(M[N.enemy_block_down + x])) return;
    M[N.enemy_rate_y + x] = 0x80; M[N.enemy_dy + x] = 1; M[N.enemy_last_dy + x] = 1;
  };

  // ---- a sprite from here to there, a step at a time, and its frames
  P.move_object = x => {
    const goY = () => { M[N.enemy_y + x] += M[N.enemy_dy + x]; return M[N.enemy_y + x] >= 0xF2; };
    const goX = () => { M[N.enemy_x + x] += M[N.enemy_dx + x]; };
    const down = M[N.enemy_rate_y + x] === 0xFF;
    if (down && goY()) { P.object_off(x); return; }
    const a = M[N.enemy_acc + x] - M[(down ? N.enemy_rate_x : N.enemy_rate_y) + x];
    M[N.enemy_acc + x] = a < 0 ? a + M[N.enemy_acc_add + x] : a;
    if (down) { if (a < 0) goX(); return; }
    if (a < 0 && goY()) { P.object_off(x); return; }
    goX();
  };
  P.object_off = x => { M[N.enemy_state + x] = 0; M[N.enemy_y + x] = 0; M[N.enemy_x + x] = 0; };
  P.animate_object = x => {
    if (M[N.enemy_anim_delay + x] < M[N.enemy_anim_timer + x]) {
      M[N.enemy_anim_timer + x] = 0;
      let y = M[N.enemy_anim + x];
      while (!M[N.anim_lists + y]) {                 // a list's end: where it goes on, or 0
        const to = M[N.anim_lists + y + 1];
        if (!to) { P.object_off(x); return; }
        M[N.enemy_anim + x] = y = to;
      }
      M[N.slot_shape_8 + x] = M[N.anim_lists + y]; M[N.enemy_anim + x] = y + 1;
    }
    M[N.enemy_anim_timer + x]++;
  };
  // a straight line from object 8 + x to object 0: the longer way a step every time, the shorter
  // when the accumulator borrows
  P.aim_at_vaus = x => {
    const way = (from, to, d, size) => { const back = M[from] >= M[to]; M[size] = back ? M[from] - M[to] : M[to] - M[from]; M[d + x] = back ? 0xFF : 1; };
    way(N.enemy_x + x, N.obj_x, N.enemy_dx, N.aim_dx);
    way(N.enemy_y + x, N.obj_y, N.enemy_dy, N.aim_dy);
    const dx = M[N.aim_dx], dy = M[N.aim_dy], flat = dy < dx, long = flat ? dx : dy;
    M[(flat ? N.enemy_rate_x : N.enemy_rate_y) + x] = 0xFF; M[(flat ? N.enemy_rate_y : N.enemy_rate_x) + x] = flat ? dy : dx;
    M[N.enemy_acc + x] = long; M[N.enemy_acc_add + x] = long;
  };

  // ---- enemies keep off each other
  P.enemies_vs_enemies = () => {
    for (let y = 2; y >= 0; y--) {
      if (!live(y)) continue;
      M[N.index_save] = y;
      for (let x = 2; x >= 0; x--) {
        if (x === y || !live(x)) continue;
        if (!M[N.enemy_dx + x]) P.enemy_bump_v(x, y);
        else { if (M[N.enemy_dy + x]) P.enemy_bump_v(x, y); P.enemy_bump_h(x, y); }
      }
    }
  };
  // x turns back from y when it is just past it along a, and beside it along b
  const bump = (x, y, a, b, d, blocked, clear) => {
    const back = up(M[d + x]);
    if (back) {
      const v = M[a + x] - 0x0C & 255;
      if (v < M[a + y] || (v - 2 & 255) >= M[a + y]) return;
    } else {
      const v = M[a + x] + 0x0C & 255;
      if (v >= M[a + y] || (v + 2 & 255) < M[a + y]) return;
    }
    const w = M[b + x] - 0x0C & 255;
    if (w >= M[b + y] || (w + 0x18 & 255) < M[b + y]) return;
    if (!up(M[(back ? blocked : clear) + x])) M[d + x] = back ? 1 : 0xFF;
  };
  P.enemy_bump_v = (x, y) => bump(x, y, N.enemy_y, N.enemy_x, N.enemy_dy, N.enemy_block_down, N.enemy_block_up);
  P.enemy_bump_h = (x, y) => bump(x, y, N.enemy_x, N.enemy_y, N.enemy_dx, N.enemy_block_right, N.enemy_block_left);

  // ---- and are destroyed by whatever touches them
  P.balls_vs_enemies = () => {
    for (let x = 2; x >= 0; x--) {
      if (!M[N.ball_active + x]) continue;
      for (P.y = 2; P.y < 0x80; P.y = P.y - 1 & 255) if (live(P.y)) { P.ball_enemy_v(x, P.y); P.ball_enemy_h(x, P.y); }
    }
  };
  // within 12 either way
  const near = (p, q) => { const v = p - 0x0C & 255; return v < q && (v + 0x18 & 255) >= q; };
  P.ball_enemy_v = (x, y) => {
    if (!near(M[N.ball_y + x], M[N.enemy_y + y]) || !near(M[N.ball_x + x], M[N.enemy_x + y])) return;
    const back = up(M[N.ball_dy + x]);
    if (!P.enemy_destroyed(x, y)) M[N.ball_dy + x] = back ? 1 : 0xFF;
  };
  P.ball_enemy_h = (x, y) => {
    const v = M[N.ball_x + x] - 0x0C & 255, q = M[N.enemy_x + y], back = up(M[N.ball_dx + x]);
    // going left the far side is taken from the near one where it should be added, so it never fits
    if (v >= q || (back ? v - 0x19 & 255 : v + 0x18 & 255) < q) return;
    if (!near(M[N.ball_y + x], M[N.enemy_y + y])) return;
    if (!P.enemy_destroyed(x, y)) M[N.ball_dx + x] = back ? 1 : 0xFF;
  };
  // Gives the ball's wait before it may bounce off the bat again, or 0 when a jingle holds the
  // sound: with 0 the ball turns. P.y is y as it leaves it, which a jingle changes.
  P.enemy_destroyed = (x, y) => {
    M[N.enemy_anim + y] = 0; M[N.enemy_anim_delay + y] = 1; M[N.enemy_state + y] = 0xFF; M[N.slot_colour_8 + y] = 7;
    P.y = y;
    if (P.rb(N.tune_hold) && M[N.tune_hold_kind] === 2) {
      M[N.points_pending] = 0x10;
      P.add_score();
      P.y = M[N.current_player] ? 3 : 0;
      return 0;
    }
    M[N.tune_hold_kind] = 1; P.store(N.tune_hold, 0x1E);
    M[N.index_save] = y;
    P.effect(0x21D1);
    M[N.points_pending] = 0x10;
    P.add_score();
    return M[N.ball_cooldown + x];
  };
  P.vaus_vs_enemies = () => {
    for (P.y = 2; P.y < 0x80; P.y = P.y - 1 & 255) {
      const y = P.y;
      if (!live(y)) continue;
      const top = M[N.obj_y] - 8 & 255;
      if (top >= M[N.enemy_y + y] || (top + 0x22 & 255) < M[N.enemy_y + y]) continue;
      M[N.width_tmp] = M[N.vaus_stretch] + 3;
      if ((M[N.vaus_x] + M[N.width_tmp] & 255) < M[N.enemy_x + y]) continue;
      M[N.width_tmp] = 2 * M[N.vaus_stretch];
      if ((M[N.vaus_x] - M[N.width_tmp] & 255) >= M[N.enemy_x + y]) continue;
      if (P.round() === 0x20) { P.vaus_destroyed(); return; }
      P.enemy_destroyed(M[N.current_player], y);
    }
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
