// The balls: their steps, the walls and the bat, and what a brick does when one hits it.
(function (root) {
'use strict';
const N = root.ArkanoidNames;
root.ArkanoidGroups.ball = function (P) {
  const M = P.M, io = P.io, t = P.tick;
  const neg = a => { M[a] = -M[a]; };
  const up = v => v & 0x80;

  P.held_ball = () => {
    if (!M[N.ball_held]) return;
    if (P.rb(N.frame_counter) >= 0x80 || M[N.fire_now]) { P.ball_release(); P.c = 1; return; }
    const x = M[N.ball_active + 2] ? 2 : M[N.ball_active + 1] ? 1 : 0;
    M[N.ball_x + x] = M[N.vaus_x] - M[N.catch_offset]; M[N.ball_y + x] = M[N.obj_y] + 8;
  };
  P.ball_release = () => { M[N.ball_cooldown] = 5; M[N.ball_held] = 0; P.effect(0x2000); };

  // as many steps this frame as the speed says, and one more when the fraction carries
  P.move_balls = () => {
    t(12);
    if (M[N.ball_held]) return;
    t(50);
    const acc = M[N.speed_acc] + M[N.ball_speed_frac] + P.c;
    M[N.speed_acc] = acc;
    M[N.ball_steps] = Math.min(0x0B, M[N.ball_speed] + (acc >> 8) & 255);
    do {
      t(26);
      for (let x = 2; x >= 0; x--) { t(12); if (M[N.ball_active + x]) { t(12); P.move_ball(x); P.ball_vs_bricks(x); } }
      P.bat_collision();
    } while (--M[N.ball_steps]);
    // no slower than the time since the life began
    const least = P.rb(N.frame_counter_hi) >> 2;
    if (least >= M[N.ball_speed] && least < 0x0C) { M[N.ball_speed] = least; M[N.ball_speed_frac] = 0; }
  };
  // one step: along one axis every time, along the other when its accumulator borrows
  P.move_ball = x => {
    const across = M[N.ball_rate_y + x] === 0xFF, acc = M[N.ball_acc + x] - M[(across ? N.ball_rate_x : N.ball_rate_y) + x];
    const goY = () => { M[N.ball_y + x] += M[N.ball_dy + x]; return M[N.ball_y + x]; };
    const out = y => y < 0x3B || y >= 0xFC;
    let y;
    if (across && out(y = goY())) return edge(x, y);
    M[N.ball_acc + x] = acc < 0 ? acc + M[N.ball_acc_add + x] : acc;
    if (across && acc >= 0) return;
    if (!across && acc < 0 && out(y = goY())) return edge(x, y);
    const at = M[N.ball_x + x] += M[N.ball_dx + x], bx = M[N.ball_x + x];
    if (up(M[N.ball_dx + x])) { if (bx >= 0x24) return; M[N.ball_x + x]++; } else { if (bx < 0xE8) return; M[N.ball_x + x]--; }
    // a side wall
    M[N.ball_acc + x] = 0;
    neg(N.ball_dx + x);
    if (++M[N.ball_loop_count + x] >= 0x32) P.bounce_reangle(x);
  };
  // the top wall sends it back; past the bottom it is lost
  function edge(x, y) {
    if (y >= 0x3B) { M[N.ball_active + x] = 0; M[N.ball_y + x] = 0; M[N.ball_x + x] = 0; return; }
    neg(N.ball_dy + x); M[N.ball_y + x]++; M[N.ball_cooldown + x] = 2;
  }
  // Fifty bounces with no brick broken: another angle, one of two by the line the beam is on
  P.bounce_reangle = x => {
    if (M[N.ball_rate_y + x] === 0xFF) { M[N.ball_rate_y + x] = 0x80; M[N.ball_rate_x + x] = 0xFF; } else {
      M[N.ball_rate_y + x] = 0xFF;
      M[N.ball_rate_x + x] = P.beam() & 1 ? 0xF0 : 0x40;
    }
    M[N.ball_loop_count + x] = 0;
  };
  P.beam = () => io.vicRead(0x12);

  // ---- the bat: where the ball meets it sets its angle, three to a side
  P.bat_collision = () => {
    if (M[N.ball_held]) return;
    for (let x = 2; x >= 0; x--) {
      if (!M[N.ball_active + x]) continue;
      if (onBat(x)) {
        const s = M[N.vaus_stretch], off = M[N.vaus_x] + 6 - M[N.ball_x + x] & 255, left = !up(off);
        let d = left ? off : -off & 255;
        if (s !== 4) d >>= 1;
        const steep = d < 4 ? !left : d < 8 ? left : null;      // the two inner thirds are the other way round on the right
        M[N.ball_rate_y + x] = steep === null ? 0x80 : 0xFF;
        M[N.ball_rate_x + x] = steep === null ? 0xFF : steep ? 0x40 : 0xF0;
        if (!!up(M[N.ball_dx + x]) !== left) neg(N.ball_dx + x);
        neg(N.ball_dy + x);
        M[N.catch_offset] = M[N.vaus_x] - M[N.ball_x + x];
        M[N.ball_acc + x] = 0; M[N.ball_cooldown + x] = 5;
        if (M[N.catch_power] && !P.rb(N.tune_hold)) {
          P.effect(0x228B);
          M[N.ball_held] = 1; P.store(N.frame_counter, 1);
        } else if (!P.rb(N.tune_hold)) P.effect(0x2000);
      }
      if (M[N.ball_cooldown + x]) M[N.ball_cooldown + x]--;
    }
  };
  function onBat(x) {
    const top = M[N.obj_y] + 0x0C & 255;
    if (top < M[N.ball_y + x] || (top - 3 & 255) >= M[N.ball_y + x]) return false;
    M[N.width_tmp] = M[N.vaus_stretch] + 2;
    const a = M[N.vaus_x] + 0x11;
    if (((a & 255) + (a >> 8) + M[N.width_tmp] & 255) < M[N.ball_x + x]) return false;
    M[N.width_tmp] = 2 * M[N.vaus_stretch];
    if ((M[N.vaus_x] - M[N.width_tmp] & 255) >= M[N.ball_x + x]) return false;
    return !M[N.ball_cooldown + x];
  }

  // ---- the bricks, by the cell the ball is about to enter: above, to a side, below
  P.ball_vs_bricks = x => {
    if (!M[N.ball_active + x] || M[N.ball_y + x] >= 0xC0 || M[N.ball_y + x] < 0x3B) return;
    const bx = M[N.ball_x + x], brick = y => up(M[P.at(N.scr_ptr, y)]), middle = ((bx - 0x1E & 0xF0) >> 3) + 0x29;
    P.row_pointers(M[N.ball_y + x] - 0x3B >> 2 & 0xFE);
    if (up(M[N.ball_dy + x]) && brick(middle)) return P.ball_hit_above(x, middle);
    if (up(M[N.ball_dx + x])) {
      const y = ((bx - 0x18 & 255) >> 3) + 0x28;
      if (brick(y)) return P.ball_hit_left(x, y);
    } else {
      const y = ((bx - 0x24 & 255) >> 3) + 0x2A;
      if (brick(y)) return P.ball_hit_right(x, y);
    }
    if (up(M[N.ball_dy + x])) return;
    P.row_pointers(M[N.ball_y + x] - 0x38 >> 2 & 0xFE);
    if (brick(middle)) P.ball_hit_below(x, middle);
  };
  const turn = (x, a) => { neg(a + x); if (++M[N.ball_loop_count + x] >= 0x32) P.bounce_reangle(x); };
  const cell = (x, dy, dx) => { M[N.hit_row] = (M[N.ball_y + x] - dy & 255) >> 3; M[N.hit_col] = (M[N.ball_x + x] - dx & 255) >> 3 & 0xFE; };
  P.ball_hit_left = (x, y) => { turn(x, N.ball_dx); P.cell_left(x); P.brick_hit(x, y); P.speed_up(); };
  P.ball_hit_right = (x, y) => { turn(x, N.ball_dx); P.cell_right(x); P.brick_hit(x, y); P.speed_up(); };
  P.ball_hit_below = (x, y) => { turn(x, N.ball_dy); P.cell_below(x); P.brick_hit(x, y); P.speed_up(); };
  P.ball_hit_above = (x, y) => { turn(x, N.ball_dy); P.cell_above(x); P.speed_up(); P.brick_hit(x, y); };
  P.cell_above = x => cell(x, 0x33, 0x1E);
  P.cell_below = x => cell(x, 0x2E, 0x1E);
  P.cell_left = x => cell(x, 0x33, 0x21);
  P.cell_right = x => cell(x, 0x33, 0x10);
  P.speed_up = () => { if (M[N.ball_speed_frac] < 0xFC) M[N.ball_speed_frac] += 4; };

  // The cell y from the row's pointer is hit, by ball x or by laser shot x
  P.brick_hit = (x, y) => {
    if (P.round() === 0x20) {
      const c = M[P.at(N.scr_ptr, y)];
      if (c < 0x80 || c >= 0xE8) return;
      M[N.bricks_left]--; M[N.doh_flash_count] = 1;
      P.effect(0x23A2);
      return;
    }
    y = y - 1 & 0xFE | 1;
    M[N.save_y] = y;
    M[N.ball_acc + x] = 0;
    M[N.brick_colour] = P.colour(N.col_ptr, y) & 7;
    const c = M[P.at(N.scr_ptr, y)];
    if (c >= 0x8A) P.gold_brick_hit(y);
    else if (c < 0x82 || P.silver_brick_hit(y)) P.brick_broken(x, y);
  };
  const ring = () => { if (!P.rb(N.tune_hold)) P.effect(0x2174); };
  // the brick's slot among the round's silver and gold ones, from the last
  P.gold_brick_hit = y => {
    P.setWord(N.scr_ptr, P.word(N.scr_ptr) + y);
    const at = P.word(N.scr_ptr);
    for (let k = M[N.metal_count]; k; k--) {
      if (!M[N.metal_state + k]) continue;
      M[N.save_y] = k;
      if (P.word(N.metal_pos + 2 * k) !== at) continue;
      M[at] = 0x8D; M[at + 1] = 0x91; M[N.metal_state + k] = 0x80;
      ring();
    }
  };
  // true when it breaks
  P.silver_brick_hit = y => {
    P.setWord(N.scr_ptr, P.word(N.scr_ptr) + y);
    const at = P.word(N.scr_ptr);
    for (let k = M[N.metal_count]; k; k--) {
      if (!M[N.metal_state + k]) continue;
      M[N.index_save] = k;
      if (P.word(N.metal_pos + 2 * k) !== at) continue;
      if (!M[N.metal_hits + k]) {
        M[N.metal_state + k] = 0;
        P.setWord(N.scr_ptr, at - M[N.save_y]);
        return true;
      }
      M[at] = 0x85; M[at + 1] = 0x89; M[N.metal_state + k] = 0x80;
      ring();
    }
    return false;
  };
  P.brick_broken = (x, y) => {
    M[N.bricks_left]--;
    const s = P.word(N.scr_ptr), scr = k => (s + (k & 255)) & 0xFFFF, brick = k => up(M[scr(k)]);
    const put = (k, c) => { M[scr(k)] = c; P.setColour(N.col_ptr, k & 255, M[N.bg_colour]); };
    // the background again in its two cells, in shadow where a brick stands above to the left; and
    // the two its own shadow fell on
    M[N.shadow_offset] = brick(y - 0x2A) || brick(y - 0x29) ? 0x10 : 0;
    put(y, P.background_char_at() + M[N.shadow_offset]);
    M[N.shadow_offset] = brick(y - 0x28) ? 0x10 : 0;
    M[N.hit_col]++;
    put(y + 1, P.background_char_at() + M[N.shadow_offset]);
    M[N.hit_row]++;
    if (!brick(y + 0x29)) put(y + 0x29, P.background_char_at());
    if (!brick(y + 0x2A)) { M[N.hit_col]++; put(y + 0x2A, P.background_char_at()); }
    P.maybe_capsule(x);
    M[N.points_pending] = M[N.brick_points + M[N.brick_colour]];
    M[N.ball_loop_count + x] = 0;
    if (!P.rb(N.tune_hold)) P.effect(0x205D);
    P.add_score();
  };
  // the background's character at hit_row and hit_col: a pattern of four by four
  P.background_char_at = () => { M[N.pattern_tmp] = M[N.hit_row] << 2 & 0x0C; return (M[N.hit_col] & 3) + M[N.pattern_tmp] + M[N.bg_char_base]; };
  // a capsule falls from the brick when none is falling, one ball is in play and the frame counter
  // says so
  P.maybe_capsule = x => {
    if (M[N.capsule_type]) return;
    M[N.x_save] = x;
    if (M[N.ball_active] + M[N.ball_active + 1] + M[N.ball_active + 2] !== 1 || !M[N.bricks_left]) return;
    let type = P.choose_capsule(x);
    if (type & 0x80) return;
    // the one caught last does not come again
    for (;;) { type &= 7; if (!type) type = 1; if (type !== M[N.last_capsule]) break; type++; }
    M[N.slot_colour_7] = M[N.capsule_colours + type]; M[N.capsule_type] = type;
    for (let k = 7; k >= 0; k--) M[N.capsule_letter_now + k] = M[N.capsule_letters + 8 * type - 7 + k];
    M[N.capsule_y] = (M[N.hit_row] << 3) + 0x32;
    M[N.capsule_x] = ((M[N.hit_col] - 1 & 0xFE) + 2 << 3) + 0x0E;
  };
  P.choose_capsule = x => {
    const f = P.rb(N.frame_counter);
    if (f >= 0xA0 || (f < 0x20 && f >= 0x0A)) return 0xFF;
    if (f < 0x20) {
      if (M[N.lives_p1 + M[N.current_player]] & 2) return 6;
      if (P.rb(N.frame_counter_hi) >= 0x12) return 5;
      if (M[N.metal_count] >= 4) return 4;
      if (M[N.ball_y + x] < 0x80) return 3;
    }
    return ((P.rb(N.frame_counter) ^ M[N.ball_x + x]) & 3) === 2 ? 1 : 2;
  };

  // every fourth frame the shine of a silver or gold brick goes a step on; a hit counts when it ends
  P.silver_shine = () => {
    if (M[N.shine_divider] !== 3) { M[N.shine_divider]++; P.c = 0; t(22); return; }
    M[N.shine_divider] = 0;
    t(26);
    P.c = 1;
    for (let k = M[N.metal_count]; k; k--) {
      t(13);
      if (!(M[N.metal_state + k] & 0x80)) continue;
      t(56);
      const at = P.word(N.metal_pos + 2 * k), c = M[at] + 3;
      P.setWord(N.scr_ptr, at);
      M[at]--; M[at + 1] = c;
      P.c = (c & 255) >= 0x86 ? 1 : 0;
      if (c !== 0x8E && c !== 0x86) continue;
      t(22);
      M[N.metal_state + k] = 1;
      if (!(M[N.metal_hits + k] & 0x80)) M[N.metal_hits + k]--;
    }
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
