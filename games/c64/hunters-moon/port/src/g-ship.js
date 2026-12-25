// The ship, from the interrupt: the scroll, the steering ($2055-$243C), its collisions ($1F12) and its
// shots ($27A5-$29C6). The world moves a cell in four frames at most: scroll_fine moves the picture by
// pixels, and scroll_step swaps the two screens and steers once every fourth frame.
(function (root) {
'use strict';
const N = root.HunterNames;
root.HunterGroups.ship = function (P) {
  const M = P.M, io = P.io, neg = P.neg;
  const at = (table, x) => M[table + x];
  const add = (a, v) => { M[a] += v; };            // a byte takes the sum modulo 256

  P.scroll_fine = () => {
    if (neg(N.starting) || neg(N.stopped)) return;
    const h = M[N.heading], s = at(N.fine_steps, 4 * M[N.speed] + M[N.step_frame]);
    M[N.fine_step] = s;
    const move = (d, a) => { if (d) M[a] = M[a] + (d & 0x80 ? s : at(N.fine_dir, s)) & 7; };
    move(at(N.dir_dx, h), N.fine_x);
    move(at(N.dir_dy, h), N.fine_y);
  };
  P.scroll_step = () => {
    if (P.inc(N.step_frame) < 4) return;
    M[N.step_frame] = M[N.erase_done] = 0;
    if (neg(N.exploding) || neg(N.level_won)) { M[N.turning] = M[N.turn_half] = 0; M[N.steer_command] = 0x0D; return P.steer(); }
    if (!neg(N.turning)) P.steer_read();
    P.steer_turn();
    P.steer();
  };
  const toNext = () => { M[N.view_col] = M[N.next_x]; M[N.view_row] = M[N.next_y]; };
  const fineAt = h => { M[N.fine_x] = at(N.heading_fine_x, h); M[N.fine_y] = at(N.heading_fine_y, h); };
  P.steer = () => {
    const setting = neg(N.starting) || neg(N.stopping);
    if (!neg(N.stopped) && !setting) {
      const s = M[N.speed];
      if (P.inc(N.speed_sub) < at(N.speed_period, s)) {
        if (at(N.speed_move_at, s) === M[N.speed_sub]) toNext();
        return P.steer_flip();
      }
    }
    if (neg(N.stopped) || !setting) M[N.speed_sub] = 0;
    if (neg(N.stopping)) { M[N.fine_x] = M[N.fine_y] = M[N.stopping] = 0; M[N.star_flag_stop] = 0xFF; }
    else if (neg(N.starting)) { fineAt(M[N.heading]); M[N.starting] = 0; M[N.star_flag_start] = 0xFF; return P.steer_next(); }
    M[N.steer_latched] = 0;
    if (neg(N.turning)) return P.steer_next();
    const c = M[N.steer_command];
    if (c === 0x0E) return P.steer_thrust();
    if (c === 0x0F) M[N.stopped_by_brake] = 0xFF;
    else if (c !== 0x0D && c !== 9 && c !== 5 && M[N.speed]) return P.steer_next();
    P.steer_slow();
  };
  // against the heading the ship slows by three, to a stop; with the stick centred, as its engine has it
  P.steer_slow = () => {
    if (neg(N.stopped)) return P.steer_next();
    if (!neg(N.stopped_by_brake)) { M[N.speed]--; M[N.speed]--; }
    else {
      M[N.cruise_speed] = 2;
      const e = M[N.engine];
      if (e === 2 || (e && M[N.speed] < 2 && M[N.speed])) return P.steer_next();
    }
    if (P.dec(N.speed) & 0x80) {
      M[N.speed] = 0; M[N.stopped] = 0xFF;
      if (M[N.fine_x]) { M[N.next_x]--; M[N.view_col]--; }
      if (M[N.fine_y]) { M[N.next_y]--; M[N.view_row]--; }
      M[N.stopping] = 0xFF; M[N.heading_stopped] = M[N.heading];
    }
    P.steer_next();
  };
  P.steer_thrust = () => {
    if (!neg(N.stopped)) { if (P.inc(N.speed) >= 3) M[N.speed]--; return P.steer_next(); }
    if (neg(N.bonus)) return P.steer_next();
    M[N.stopped] = 0;
    M[N.speed] = M[N.sticks] & 0x10 ? 0 : 2;       // with fire held it leaps away
    const h = M[N.heading], fwd = d => d !== 0 && !(d & 0x80);
    if (fwd(at(N.dir_dx, h))) M[N.view_col]++;
    if (fwd(at(N.dir_dy, h))) M[N.view_row]++;
    M[N.starting] = 0xFF;
    P.steer_flip();
  };
  P.steer_next = () => {
    if (!neg(N.stopped) && !neg(N.turn_moved)) {
      const h = M[N.heading];
      M[N.next_x] = M[N.view_col] + at(N.dir_dx, h); M[N.next_y] = M[N.view_row] + at(N.dir_dy, h);
      if (M[N.speed] === 2) toNext();
    }
    P.steer_flip();
  };
  P.steer_flip = () => {
    M[N.turn_moved] = M[N.stopped_by_brake] = 0;
    M[N.screen_buf] ^= 1;
    P.tick(24); io.vicWrite(0x18, M[N.screen_buf] ? 0xDE : 0xCE);
    M[N.prev2_x] = M[N.prev_x]; M[N.prev_x] = M[N.view_col];
    M[N.prev2_y] = M[N.prev_y]; M[N.prev_y] = M[N.view_row];
  };
  P.steer_read = () => {
    const d = at(N.stick_dirs, M[N.sticks] & 15);
    if (d === 0x0F) { if (!neg(N.steer_latched)) M[N.steer_command] = d; return; }
    M[N.steer_dir] = d;
    const c = at(N.steer_commands, at(N.steer_offsets, M[N.heading]) + d & 7);
    M[N.steer_command] = c;
    if (c !== 0x0E) M[N.steer_latched] = 0xFF;
  };
  // half a heading at a time, and straight on into the next turn while the stick asks for one
  P.steer_turn = () => {
    for (;;) {
      if (!neg(N.turning)) {
        // between cells the ship cannot turn: at speed 1 it waits for its second sub-step
        const c = M[N.steer_command], still = neg(N.stopped), v = M[N.speed];
        const free = v ? v === 2 || M[N.speed_sub] !== 0 : still;
        let dir = 0;
        if (free) {
          if (still && !(c & 2)) dir = 0xFF;
          else if (!(c & 8)) dir = 1;
          else if (!(c & 4)) dir = 0xFF;
        }
        if (!dir) { M[N.turn_repeat] = 0; return; }
        M[N.turn_dir] = dir;
        if (M[N.speed] >= 2 && neg(N.turn_repeat)) M[N.speed] = M[N.speed_sub] = 1;
        M[N.turning] = 0xFF; M[N.steer_latched] = 0;
        M[N.steer_command] = at(N.stick_dirs, M[N.sticks] & 15);
        if (!neg(N.stopped)) return;
      }
      const dir = M[N.turn_dir];
      let second = neg(N.turn_half);
      if (!second) {
        if (!neg(N.stopped)) {
          M[N.turn_moved] = 0xFF;
          const x = M[N.heading] + dir & 7, [dx, dy] = dir & 0x80 ? [N.turn_dx_b, N.turn_dy_b] : [N.turn_dx_a, N.turn_dy_a];
          add(N.view_col, at(dx, x)); M[N.next_x] = M[N.view_col];
          add(N.view_row, at(dy, x)); M[N.next_y] = M[N.view_row];
          if (dir & 0x80) M[N.star_flag_side] = 0xFF;
        }
        M[N.turn_pos] = 2 * M[N.heading] + dir & 15;
        if (neg(N.stopped)) second = true; else M[N.turn_half] = 0xFF;
      }
      if (second) {
        M[N.turning] = M[N.turn_half] = 0;
        M[N.turn_pos] = M[N.turn_pos] + dir & 15; M[N.heading] = M[N.turn_pos] >> 1;
        if (!neg(N.stopped)) { fineAt(M[N.heading]); M[N.star_flag_turn] = 0xFF; }
      }
      P.ship_frames(M[N.turn_pos]);
      if (neg(N.stopped) || neg(N.turning)) return;
      M[N.turn_repeat] = 0xFF;
      P.steer_read();
    }
  };
  P.ship_frames = pos => { for (let y = 0; y < 3; y++) M[N.ship_now + y] = at(N.heading_frames, 4 * pos + y); };

  // ---- what the ship touches: five cells round the centre of the screen shown
  P.ship_collide = () => {
    if (neg(N.ship_lost) || neg(N.level_won)) return;
    if (neg(N.exploding)) return P.ship_blast_step();
    const moving = neg(N.starting) || (!neg(N.stopping) && neg(N.stopped));
    M[N.collide_lo] = M[N.collide2_lo] = moving ? 0xF2 : at(N.collide_at, M[N.heading]);
    const from = M[N.screen_buf] ? P.word(N.collide2_lo) : P.word(N.collide_lo);
    for (let x = 4; x >= 0; x--) {
      const c = M[from + at(N.collide_cells, x)];
      if (c < 0x11 || c >= 0xC9) continue;
      if (c >= 0xC0 || (c >= 0x5D && c < 0x66)) return P.starcell_hit();
      if (c >= 0x19 || (!neg(N.shield_on) && !neg(N.glowing))) return P.ship_explode();
    }
  };
  P.ship_explode = () => {
    M[N.sfx_explosion] = M[N.exploding] = M[N.blast_count] = 0xFF; M[N.blast_delay] = 5;
    P.ship_blast_step();
  };
  P.ship_blast_step = () => {
    if (P.inc(N.blast_delay) < 6) return;
    M[N.blast_delay] = 0;
    const n = P.inc(N.blast_count);
    if (n < 10) {
      M[N.blast_frame] = 4 * n + 0x58;
      for (let y = 0; y < 4; y++) { M[N.ship_now + y] = M[N.blast_frame]; M[N.blast_frame]++; }
      return;
    }
    M[N.ship_hidden] = 0xFF;
    if (neg(N.one_life_switch)) M[N.game_over] = 0xFF;
    else if (P.dec(N.lives) & 0x80) { M[N.lives]++; M[N.game_over] = 0xFF; }
    M[N.frames] = 0; M[N.ship_lost] = 0xFF;
  };
  P.starcell_hit = () => {
    const hx = (M[N.prev2_x] & 0x7F) + 0x12 & 0x7F;
    M[N.hit_x] = hx;
    for (let x = 3; x >= 0; x--) {
      if ((M[N.lvl_cell_cols + x] - hx & 255) >= 3) continue;
      const hy = (M[N.prev2_y] & 0x3F) + 0x0D & 0x3F;
      M[N.hit_y] = hy;
      if ((M[N.lvl_cell_rows + x] - hy & 255) >= 3) continue;
      M[N.starcell_touched + x] = M[N.glowing] = M[N.sfx_starcell] = 0xFF; M[N.frames] = 0;
      return;
    }
  };

  // ---- the shots: three at most, each two bricks wide
  P.shots = () => {
    if (P.inc(N.fire_delay) >= 6) M[N.fire_delay] = 6;
    if (M[N.fire_delay] >= 6) {
      if (neg(N.exploding) || neg(N.level_won)) return;
      const f = M[N.sticks] & 0x10;
      if (f !== M[N.fire_last]) { M[N.fire_last] = f; M[N.sfx_wave_shot] = f ? 0x10 : 0x11; M[N.sfx_request] = 0x12; }
      if (!f) P.shot_fire();
    }
    M[N.shot_index] = 2;
    for (;;) {
      const y = M[N.shot_index];
      if (M[N.shot_live + y]) P.shot_move(y);
      if (P.dec(N.shot_index) & 0x80) return;
    }
  };
  P.shot_fire = () => {
    if (P.inc(N.shot_slot) >= 3) M[N.shot_slot] = 0;
    const y = M[N.shot_slot], h = M[N.heading];
    M[N.shot_live + y] = 0xFF; M[N.fire_delay] = M[N.shot_age + y] = 0; M[N.shot_heading + y] = h;
    const p = 0x71F1 + at(N.shot_start, h);
    M[N.shot_ptr_lo + y] = p; M[N.shot_ptr_hi + y] = p >> 8;
    if (!neg(N.stopped) && (h === 2 || h === 6)) M[N.shot_ptr_lo + y]--;
  };
  P.shot_move = y => {
    const x = M[N.shot_heading + y];
    M[N.shot_age + y]++;
    if (M[N.shot_age + y] >= at(N.shot_ranges, x)) { M[N.shot_live + y] = M[N.hit_first] = M[N.hit_second] = 0; return; }
    let p = M[N.shot_ptr_lo + y] | M[N.shot_ptr_hi + y] << 8;
    p = p + (at(N.shot_signs, x) & 0x80 ? -1 : 1) * at(N.shot_steps, x) & 0xFFFF;
    M[N.shot_ptr_lo + y] = p; M[N.shot_ptr_hi + y] = p >> 8;
    P.setWord(N.shot_ptr_a_lo, p); M[N.shot_ptr_b_lo] = p; M[N.shot_ptr_b_hi] = (p >> 8) + 4;
    const scr = M[N.screen_buf] ? P.word(N.shot_ptr_b_lo) : p;
    const solid = c => c >= 0x11 && c < 0xC0;
    // the cell each half covers, then the one between them
    const cells = [1, at(N.shot_cell2_a, x), at(N.shot_cell2_b, x)];
    M[N.hit_cell] = 0;
    let n = 0;
    if (neg(N.hit_first) || !solid(M[scr + 1])) n = neg(N.hit_second) || !solid(M[scr + cells[1]]) ? 2 : 1;
    if (n === 2 && !solid(M[scr + cells[2]])) n = 3;
    M[N.hit_cell] = n;
    if (n === 3) return P.shot_draw(x, scr, cells);
    const o = cells[n] + M[N.shot_ptr_a_lo];
    M[N.hit_char] = M[scr + cells[n]];
    M[N.hit_ship_x] = M[N.prev2_x]; M[N.hit_ship_y] = M[N.prev2_y];
    M[N.hit_ofs_lo] = o; M[N.hit_ofs_hi] = M[N.shot_ptr_a_hi] + (o >> 8) & 3;
    if (n !== 1) M[N.hit_first] = 0xFF;
    if (n !== 0) M[N.hit_second] = 0xFF;
    M[N.hit_pending] = 0xFF; M[N.fire_delay] = 6; M[N.shot_live + M[N.shot_index]] = 0;
    if (neg(N.hit_first) && neg(N.hit_second)) M[N.hit_first] = M[N.hit_second] = 0;
  };
  P.shot_draw = (x, scr, cells) => {
    if (!neg(N.hit_first) && M[scr + 1] < 0xC0) M[scr + 1] = at(N.shot_chars_a, x);
    if (!neg(N.hit_second) && M[scr + cells[1]] < 0xC0) M[scr + cells[1]] = at(N.shot_chars_b, x);
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
