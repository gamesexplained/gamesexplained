// The enemies, drawn and moved by the interrupt under the picture, and the waves they come in
// ($0A83, $24B7-$2E23). Slots 0 to 6 are small planes, 7 to 9 medium bombers of two sprites, 10 the
// big bomber of three and 11 the giant of seven; a large plane takes the small ones' sprites.
(function (root) {
'use strict';
const N = root.Play1942Names;
root.Play1942Groups.enemies = function (P) {
  const M = P.M, r = P.r, w = P.w, vic = P.vic, msb = () => P.io.vicRead(0x10), sfx = n => w(N.sfx_request, n);
  const PICTURE = N.sprite_pictures, REC = N.enemy_records;

  // --- chance
  P.random_byte = () => {
    const s = M[N.rnd_seed], a = (4 * s & 255) + 0x81, b = (a & 255) + s + (a >> 8);
    M[N.rnd_seed] = b;
    return b & 255 ^ P.io.ciaRead(4);
  };
  P.roll_to_fire = a => { M[N.fire_threshold] = a + M[N.fire_bonus]; return P.random_byte() < M[N.fire_threshold]; };

  // --- drawing
  P.draw_enemies = () => {
    vic(0x17, 0); vic(0x1D, 0);
    for (let x = 0; x < 7; x++) { M[N.enemy_slot] = x; P.draw_small(x); }
    M[N.enemy_slot] = 7;
    P.draw_big(); P.draw_mediums(); P.draw_giant(); P.move_enemies();
  };
  P.draw_small = x => {
    if (!r(N.enemy_present + x)) {
      if (r(N.giant_present) || (x < 3 && r(N.big_present)) || (x > 0 && x < 3 && r(N.medium_present)) || (x > 2 && x < 5 && r(N.medium_present_2)) || (x > 4 && r(N.medium_present_3))
        || (x === 3 && r(N.left_wingman_on)) || (x === 4 && r(N.right_wingman_on))) return;
      w(PICTURE + x, 0xFF); vic(2 * x + 1, 2 * x);
      return;
    }
    if (r(N.enemy_exploding + x)) { P.explode_small(x); return; }
    const e = REC + 16 * x;
    M[N.step_size] = 2 * x; M[N.script_offset] = 8 * x;
    if (r(e)) { P.dec(e); w(PICTURE + x, 0xFF); return; }
    vic(2 * x + 1, r(e + 1)); vic(2 * x, r(e + 2));
    vic(0x10, msb() & M[N.sprite_masks + x]);
    if (r(e + 3)) vic(0x10, msb() | M[N.sprite_bits + x]);
    M[N.enemy_pointer] = r(e + 12); M[N.enemy_pointer_high] = r(e + 13);
    w(PICTURE + x, M[P.word(N.enemy_pointer) + M[N.script_picture + 8 * x]]); vic(0x27 + x, M[N.enemy_colour + x]);
  };
  P.explode_small = x => {
    const s = r(N.explosion_step + x);
    if (s === 0x12) {
      for (const a of [N.enemy_present, N.enemy_exploding, N.enemy_may_fire, N.enemy_has_shot]) w(a + x, 0);
      P.add_score(5, 5);
      sfx(5);
      if (P.dec(N.planes_to_pickup) === 0) { P.drop_pickup(); P.add_score(2, 4); }
      return;
    }
    if (s === 0) sfx(7);
    w(PICTURE + x, M[N.small_explosion_pictures + s]); vic(0x27 + x, M[N.small_explosion_colours + s]);
    P.inc(N.explosion_step + x);
  };
  // a large plane's explosion: its step, or -1 when it is over and the plane counted
  const explosion = (step, present, exploding, may_fire, has_shot) => {
    const s = r(step);
    if (s === 0x24) {
      for (const a of [present, exploding, may_fire, has_shot]) w(a, 0);
      sfx(6); P.count_kill();
      return -1;
    }
    if (s === 0) sfx(7);
    return s;
  };
  // the colour of a large plane that has been hit: red and its own by turns, faster as its hit points go
  const flashing = (hp, full, timer, flash, colour) => {
    if (r(hp) === full) return r(colour);
    if (P.dec(timer) === 0) { w(timer, r(hp)); w(flash, r(flash) ? 0 : 1); }
    return r(flash) ? r(colour) : 2;
  };
  P.draw_big = () => { if (r(N.big_present)) { if (r(N.big_exploding)) P.explode_big(); else P.show_big(); } };
  P.explode_big = () => {
    const s = explosion(N.big_explosion_step, N.big_present, N.big_exploding, N.big_may_fire, N.big_has_shot);
    if (s < 0) return;
    const p = M[N.large_explosion_pictures + s];
    w(PICTURE, p); w(PICTURE + 1, p + 1);
    for (let i = 0; i < 3; i++) vic(0x27 + i, M[N.large_explosion_colours + s]);
    w(PICTURE + 2, M[N.small_explosion_pictures + (s >> 1)]);
    P.inc(N.big_explosion_step);
  };
  P.show_big = () => {
    if (r(N.big_record)) { P.dec(N.big_record); return; }
    vic(0x10, msb() & 0xF8);
    const x = r(N.big_x_low), y = r(N.big_y);
    vic(0, x);
    if (x + 0x0C > 255) vic(0x10, msb() | 4);
    vic(4, x + 0x0C);
    if (x + 0x18 > 255) vic(0x10, msb() | 2);
    vic(2, x + 0x18);
    if (r(N.big_x_top)) vic(0x10, msb() | 7);
    vic(1, y); vic(3, y); vic(5, y + 0x15);
    const p = M[N.propeller_phase] ? 0x9B : 0x8A;
    w(PICTURE, p); w(PICTURE + 1, p + 1); w(PICTURE + 2, 0x9D);
    const c = flashing(N.big_hit_points, 16, N.big_flash_timer, N.big_flash, N.big_colour);
    for (let i = 0; i < 3; i++) vic(0x27 + i, c);
  };
  P.draw_mediums = () => {
    for (let x = 2; x >= 0; x--) { M[N.enemy_slot] = x; if (r(N.medium_present + x)) P.draw_medium(x); }
    M[N.enemy_slot] = 0xFF;
  };
  P.draw_medium = x => {
    M[N.slot_times_2] = 2 * x; M[N.slot_times_4] = 4 * x; M[N.slot_times_8] = 8 * x; M[N.slot_times_16] = 16 * x;
    const a = 1 + 2 * x, wide = M[N.medium_bits + x];           // its left sprite; both its sprites' bits
    const both = c => { vic(0x27 + a, c); vic(0x28 + a, c); };
    if (r(N.medium_exploding + x)) {
      const s = explosion(N.medium_explosion_step + x, N.medium_present + x, N.medium_exploding + x, N.medium_may_fire + x, N.medium_has_shot + x);
      if (s < 0) return;
      const p = M[N.large_explosion_pictures + s];
      w(PICTURE + a, p); w(PICTURE + a + 1, p + 1); both(M[N.large_explosion_colours + s]);
      vic(0x17, P.io.vicRead(0x17) | wide);
      P.inc(N.medium_explosion_step + x);
      return;
    }
    const e = N.medium_records + 16 * x;
    if (r(e)) { P.dec(e); return; }
    P.show_medium(x, a, wide, e, both);
  };
  P.show_medium = (x, a, wide, e, both) => {
    let high = msb() & M[N.medium_masks + x];
    vic(0x17, P.io.vicRead(0x17) | wide);
    if (r(e + 3)) high |= wide;
    const left = r(e + 2);
    vic(2 * a, left); vic(2 * a + 2, left + 0x18);
    if (left + 0x18 > 255) high |= M[N.medium_right_bits + x];
    vic(0x10, high);
    const y = r(e + 1);
    vic(2 * a + 1, y); vic(2 * a + 3, y);
    M[N.enemy_pointer] = r(e + 12); M[N.enemy_pointer_high] = r(e + 13);
    let p = M[P.word(N.enemy_pointer) + M[N.medium_picture + 8 * x]];
    // two pictures have propellers that turn
    if (p === 0x85 || p === 0x0C) p = M[N.propeller_phase] ? 0x85 : 0x0C; else if (p === 0x83 || p === 0x0E) p = M[N.propeller_phase] ? 0x83 : 0x0E;
    w(PICTURE + a, p); w(PICTURE + a + 1, p + 1);
    both(flashing(N.medium_hit_points + x, 12, N.medium_flash_timer + x, N.medium_flash + x, N.medium_colour + x));
  };
  P.draw_giant = () => { if (r(N.giant_present)) { if (r(N.giant_exploding)) P.explode_giant(); else P.show_giant(); } };
  P.explode_giant = () => {
    const s = explosion(N.giant_explosion_step, N.giant_present, N.giant_exploding, N.giant_may_fire, N.giant_has_shot);
    if (s < 0) return;
    const p = M[N.large_explosion_pictures + s], q = M[N.small_explosion_pictures + (s >> 1)];
    w(PICTURE + 1, p); w(PICTURE + 3, p); w(PICTURE + 2, p + 1); w(PICTURE + 4, p + 1);
    for (let i = 6; i >= 0; i--) vic(0x27 + i, M[N.large_explosion_colours + s]);
    w(PICTURE, q); w(PICTURE + 5, q); w(PICTURE + 6, q);
    vic(0x17, 0x20); vic(0x1D, 0x4C);
    P.inc(N.giant_explosion_step);
  };
  P.show_giant = () => {
    if (r(N.giant_record)) { P.dec(N.giant_record); return; }
    vic(0x10, msb() & 0x80);
    const x = r(N.giant_x_low);
    // the sums carry into each other, as nothing clears the carry between them
    let c = 0;
    const add = (v, n) => { const s = v + n + c; c = s >> 8; return s & 255; };
    vic(2, x);
    let v = add(x, 0x30); vic(4, v);
    v = add(v, 0x18); vic(0, v); vic(10, v);
    v = add(v, 0x18); vic(6, v);
    v = add(v, 0x18); vic(8, v);
    vic(12, x + 0x3C);
    c = 0;
    v = r(N.giant_y); vic(1, v);
    v = add(v, 0x15); for (const g of [3, 5, 7, 9, 11]) vic(g, v);
    vic(13, add(v, 0x2A));
    vic(0x17, 0x20); vic(0x1D, 0x52); vic(0x25, 13);
    for (let y = 0; y < 7; y++) w(PICTURE + y, 0x9E + y);
    const p = M[N.propeller_phase] ? 0xA0 : 0x0A;
    w(PICTURE + 2, p); w(PICTURE + 3, p + 1);
    const colour = flashing(N.giant_hit_points, 16, N.giant_flash_timer, N.giant_flash, N.giant_colour);
    for (let i = 6; i >= 0; i--) vic(0x27 + i, colour);
  };

  // --- moving
  P.move_enemies = () => {
    if (P.dec(N.propeller_timer) === 0) { M[N.propeller_timer] = M[N.propeller_pace]; M[N.propeller_phase] = M[N.propeller_phase] ? 0 : 1; }
    for (let x = 0; x < 12; x++) { M[N.enemy_slot] = x; if (!r(N.enemy_exploding + x) && r(N.enemy_present + x)) P.move_enemy(x); }
    M[N.enemy_slot] = 12;
  };
  // the fields of a record: 4 the step's number, 5 its frames, 6 and 7 the speeds, 8 and 9 the frames to
  // their next change, 10 the flags, 11 the chance of a shot, 12 and 13 the pictures, 14 the next one's
  P.move_enemy = x => {
    const e = REC + 16 * x, o = 8 * x;
    M[N.script_offset] = o;
    if (r(e)) return;
    if (!r(e + 5)) { P.inc(e + 4); P.next_script_step(x); return; }
    P.dec(e + 5);
    if (!(r(e + 7) & 0x40)) {
      const v = r(e + 7), n = v & 0x80 ? v & 0x3F : v;
      M[N.step_size] = n;
      w(e + 1, v & 0x80 ? r(e + 1) - n : r(e + 1) + n);
    }
    const top = r(e + 3);
    if (!(r(e + 6) & 0x40)) {
      const v = r(e + 6), n = v & 0x80 ? v & 0x3F : v, to = v & 0x80 ? r(e + 2) - n : r(e + 2) + n;
      M[N.step_size] = n;
      w(e + 2, to);
      w(e + 3, to > 255 ? 1 : to < 0 ? 0 : top);
    }
    if (!r(e + 14)) {
      w(e + 14, M[N.script_picture_pace + o]);
      const n = M[N.script_picture + o] + 1 & 255;
      M[N.next_picture] = M[N.script_picture + o] = n;
      M[N.enemy_pointer] = r(e + 12); M[N.enemy_pointer_high] = r(e + 13);
      if (!M[P.word(N.enemy_pointer) + n]) M[N.script_picture + o] = 0;
    }
    P.dec(e + 14);
    if (r(e + 8)) P.dec(e + 8); else { w(e + 8, M[N.script_settings + o]); P.inc(e + 6); }
    if (r(e + 9)) P.dec(e + 9); else { w(e + 9, M[N.script_y_change + o]); P.inc(e + 7); }
    P.track_player(x, e);
  };
  // towards the player where the step says so, and still where the next move would pass him
  P.track_player = (x, e) => {
    w(e + 6, r(e + 6) & 0xBF);
    M[N.enemy_x] = r(e + 2); M[N.enemy_x_high] = r(e + 3);
    if (r(e + 10) & 0x80) {
      if (!P.compare_with_player_x(M[N.enemy_x], M[N.enemy_x_high])) {
        const to = (r(e + 6) & 0x3F) + M[N.enemy_x];
        if (to > 255) M[N.enemy_x_high]++;
        if (P.compare_with_player_x(to & 255, M[N.enemy_x_high])) w(e + 6, r(e + 6) | 0x40); else w(e + 6, r(e + 6) & 0x7F);
      } else {
        const n = M[N.compare_low] = r(e + 6) & 0x3F, to = M[N.enemy_x] - n;
        if (to < 0) M[N.enemy_x_high]--;
        if (P.compare_with_player_x(to & 255, M[N.enemy_x_high])) w(e + 6, r(e + 6) | 0x80); else w(e + 6, r(e + 6) | 0x40);
      }
    }
    w(e + 7, r(e + 7) & 0xBF);
    const y = M[N.compare_low] = r(e + 1);
    if (r(e + 10) & 0x40) {
      if (y < r(N.player_y)) {
        const to = (r(e + 7) & 0x3F) + y & 255;
        if (to >= r(N.player_y)) w(e + 7, r(e + 7) | 0x40); else w(e + 7, r(e + 7) & 0x7F);
      } else {
        const n = M[N.compare_high] = r(e + 7) & 0x3F;
        if ((y - n & 255) < r(N.player_y)) w(e + 7, r(e + 7) | 0x40); else w(e + 7, r(e + 7) | 0x80);
      }
    }
    if (r(N.enemy_may_fire + x) && r(e + 10) & 0x20) P.enemy_fires(x, e);
  };
  // is the position at or beyond the player's?
  P.compare_with_player_x = (low, high) => {
    M[N.compare_high] = high; M[N.compare_low] = low;
    const px = r(N.player_x), ph = r(N.player_x_high);
    M[N.step_size] = low - px;
    return high - ph - (low < px ? 1 : 0) >= 0;
  };

  // --- firing
  P.enemy_fires = (x, e) => {
    if (!P.find_shot_slot()) return;
    if (!P.roll_to_fire(r(e + 11))) return;
    P.enemy_to_cell(e);
    let y = x;                                       // the slot marked as having a shot in the air
    if (x < 7) {
      if (r(N.enemy_has_shot + x) || M[N.shot_start_row] < 5 || M[N.shot_start_row] >= 0x17) return;
      M[N.shot_start_column]++;
    } else if (x < 10) {
      if (r(N.enemy_has_shot + x)) return;
      M[N.shot_start_row] += 3; M[N.shot_start_column] += 2;
    } else if (x === 10) {
      M[N.shot_start_row] += 3; M[N.shot_start_column] += 3;
      // the big bomber's direction is chance; the game forgets which slot it is, and marks that number's
      y = P.random_byte() & 3;
      w(e + 10, r(e + 10) & 0xE1 | M[N.big_shot_directions + y]);
    } else {
      M[N.shot_start_row] += 4;
      const c = (P.random_byte() & 15) + M[N.shot_start_column];
      M[N.shot_start_column] = (c & 255) + 2 + (c >> 8);
    }
    w(N.enemy_has_shot + y, 1);
    const s = M[N.free_shot];
    w(N.enemy_shot_column + s, M[N.shot_start_column]); w(N.enemy_shot_row + s, M[N.shot_start_row]);
    w(N.enemy_shot_drawn + s, 0); w(N.enemy_shot_right_half + s, 0); w(N.enemy_shot_lower_half + s, 0);
    w(N.enemy_shot_on + s, 1); w(N.enemy_shot_owner + s, x); w(N.enemy_shot_direction + s, r(e + 10) & 0x1E);
  };
  P.find_shot_slot = () => { for (let y = 7; y >= 0; y--) if (!r(N.enemy_shot_on + y)) { M[N.free_shot] = y; return true; } return false; };
  P.enemy_to_cell = e => {
    const y = r(e + 1), at = (r(e + 2) | r(e + 3) << 8) - 0x18 & 0xFFFF;
    M[N.shot_start_column] = (at >> 3) + 1; M[N.shot_start_high] = at >> 11;
    M[N.shot_start_row] = ((y - 0x32 & 255) >> 3) + 1;
  };
  P.drop_pickup = () => {
    P.enemy_to_cell(REC + 16 * M[N.enemy_slot]);
    w(N.pickup_column, M[N.shot_start_column] + 1); w(N.pickup_row, M[N.shot_start_row]); w(N.pickup_out, 1);
  };

  // --- the waves
  P.free_wingman_sprites = () => {
    if (r(N.left_wingman_on)) { w(N.enemy_present_3, 0); w(N.medium_present_2, 0); }
    if (r(N.right_wingman_on)) { w(N.enemy_present_4, 0); w(N.medium_present_2, 0); }
  };
  P.load_wave = () => { if (M[N.wave_wanted]) P.next_wave(); };
  P.next_wave = () => {
    P.clear_explosions(); P.clear_enemies(); P.reset_hit_points();
    M[N.wave_size] = M[N.unused_zero] = 0;
    const list = r(N.wave_pointer) | r(N.wave_pointer_high) << 8;
    r(N.wave_pointer); r(N.wave_pointer_high);                       // the game reads the pointer again
    M[N.wave_data] = M[list]; M[N.wave_data_high] = M[list + 1];
    const d = P.word(N.wave_data);
    w(N.planes_to_pickup, M[d + 2] - 1 + M[N.pickup_extra]);
    let mask = M[d] << 8 | M[d + 1];
    for (let x = 0; x < 12; x++, mask <<= 1) { const on = mask >> 15 & 1; if (on) P.inc(N.wave_size); w(N.enemy_present + x, on); }
    let at = 1;
    for (let x = 0; x < 12; x++) {
      M[N.enemy_slot] = x; M[N.mask_low] = 2 * x;
      if (r(N.enemy_present + x)) { at += 2; P.load_enemy(x, d + at); }
    }
    M[N.step_size] = at; M[N.enemy_slot] = 12;
    const next = r(N.wave_pointer) + 2;
    w(N.wave_pointer, next);
    if (next > 255) P.inc(N.wave_pointer_high);
    const n = r(N.waves_sent);
    w(N.wave_sizes + n, M[N.wave_size]); w(N.wave_kills + n, 0);
    P.inc(N.waves_sent);
    // the stage's second wave is where a late death starts again
    if (r(N.waves_sent) === 2) {
      w(N.restart_record, M[N.record_pointer]); w(N.restart_record_high, M[N.record_pointer_high]);
      w(N.restart_wave, r(N.wave_pointer)); w(N.restart_wave_high, r(N.wave_pointer_high));
    }
    M[N.wave_wanted] = 0;
    P.free_wingman_sprites();
  };
  // an enemy's definition: its script, its pictures, colour, pace, may it fire, then its first bytes
  P.load_enemy = (x, at) => {
    M[N.enemy_pointer] = M[at]; M[N.enemy_pointer_high] = M[at + 1];
    const p = P.word(N.enemy_pointer), e = REC + 16 * x;
    M[N.record_offset] = 16 * x;
    M[N.enemy_script + 2 * x] = M[p]; M[N.enemy_script_high + 2 * x] = M[p + 1];
    M[N.enemy_picture_lists + 2 * x] = M[p + 2]; M[N.enemy_picture_lists_high + 2 * x] = M[p + 3];
    M[N.enemy_colour + x] = M[p + 4]; M[N.enemy_picture_pace + x] = M[p + 5]; w(N.enemy_may_fire + x, M[p + 6]);
    for (let i = 0; i < 4; i++) w(e + i, M[p + 7 + i]);
    w(e + 4, 0);
    P.next_script_step(x);
  };
  P.next_script_step = x => {
    const e = REC + 16 * x, o = 8 * x;
    M[N.script_offset] = o;
    M[N.script_pointer] = M[N.enemy_script + 2 * x]; M[N.script_pointer_high] = M[N.enemy_script_high + 2 * x];
    M[N.picture_lists_pointer] = M[N.enemy_picture_lists + 2 * x]; M[N.picture_lists_pointer_high] = M[N.enemy_picture_lists_high + 2 * x];
    const n = M[N.step_number] = r(e + 4), y = 2 * n & 255;
    P.setWord(N.step_pointer, P.word(P.word(N.script_pointer) + y));
    P.setWord(N.pictures_pointer, P.word(P.word(N.picture_lists_pointer) + y));
    const s = P.word(N.step_pointer);
    if (!s) { w(N.enemy_present + x, 0); w(N.enemy_exploding + x, 0); w(N.enemy_may_fire + x, 0); return; }
    for (let i = 0; i < 7; i++) w(e + 5 + i, M[s + i]);
    M[N.record_offset] = 16 * x + 12;
    M[N.script_settings + o] = M[s + 3]; M[N.script_y_change + o] = M[s + 4];
    w(e + 12, M[N.pictures_pointer]); w(e + 13, M[N.pictures_pointer_high]); w(e + 14, M[N.enemy_picture_pace + x]);
    M[N.script_picture_pace + o] = M[N.enemy_picture_pace + x]; M[N.script_picture + o] = 0;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
